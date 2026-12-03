import { Injectable } from '@nestjs/common'
import { Prisma, picture_comment } from '@prisma/client'
import { BusinessStatus } from '@core/config'
import { PrismaService } from '@core/prisma/prisma.service'
import { BusinessException } from '@shared/custom-exception'
import { ReviewStatus } from '@gallery/picture/enum'
import { MessageService } from '@tools/message/message.service'
import { CommentListDto, CommentPageDto, CreateCommentDto } from './picture-comment.dto'

const visible = { hidden: false, isDelete: 0 }
const commentFields = { id: true, pictureId: true, userId: true, parentId: true, content: true, createTime: true }
const chronological = [{ createTime: 'asc' }, { id: 'asc' }] satisfies Prisma.picture_commentOrderByWithRelationInput[]
type Tx = Prisma.TransactionClient

function unavailable() {
    return new BusinessException('图片或评论不可用', BusinessStatus.OPERATION_ERROR.code)
}

@Injectable()
export class PictureCommentService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly messages: MessageService
    ) {}

    async list({ pictureId, commentId, current = 1, pageSize = 20 }: CommentListDto) {
        return this.prisma.$transaction(
            async tx => {
                const picture = await tx.picture.findFirst({
                    where: { id: pictureId, spaceId: null, reviewStatus: ReviewStatus.PASS, isDelete: 0 },
                    select: { id: true }
                })
                if (!picture) throw unavailable()
                const roots = { pictureId, parentId: null, ...visible }
                const total = await tx.picture_comment.count({ where: roots })
                let page = Math.min(current, Math.max(1, Math.ceil(total / pageSize)))
                if (commentId) {
                    const target = await tx.picture_comment.findFirst({
                        where: { id: commentId, pictureId, ...visible }
                    })
                    const root = target?.parentId
                        ? await tx.picture_comment.findFirst({ where: { id: target.parentId, ...roots } })
                        : target
                    if (root) {
                        const preceding = await tx.picture_comment.count({
                            where: {
                                ...roots,
                                OR: [
                                    { createTime: { gt: root.createTime } },
                                    { createTime: root.createTime, id: { gt: root.id } }
                                ]
                            }
                        })
                        page = Math.floor(preceding / pageSize) + 1
                    }
                }
                const threads = await tx.picture_comment.findMany({
                    where: roots,
                    orderBy: [{ createTime: 'desc' }, { id: 'desc' }],
                    skip: (page - 1) * pageSize,
                    take: pageSize,
                    select: commentFields
                })
                const replies = threads.length
                    ? await tx.picture_comment.findMany({
                          where: { pictureId, parentId: { in: threads.map(row => row.id) }, ...visible },
                          orderBy: chronological,
                          select: commentFields
                      })
                    : []
                const authors = await this.loadAuthors(tx, [...threads, ...replies])
                const withAuthor = (row: (typeof threads)[number]) => ({
                    ...row,
                    userName: authors.get(row.userId)?.userName || '图库用户',
                    userAvatar: authors.get(row.userId)?.userAvatar ?? ''
                })
                const byParent = new Map<string, ReturnType<typeof withAuthor>[]>()
                for (const reply of replies) {
                    const siblings = byParent.get(reply.parentId) ?? []
                    siblings.push(withAuthor(reply))
                    byParent.set(reply.parentId, siblings)
                }
                return {
                    list: threads.map(row => ({ ...withAuthor(row), replies: byParent.get(row.id) ?? [] })),
                    total,
                    commentCount: await tx.picture_comment.count({ where: { pictureId, ...visible } }),
                    current: page,
                    pageSize
                }
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
        )
    }

    async create(dto: CreateCommentDto, userId: string) {
        const content = dto.content.trim()
        if (!content) throw new BusinessException('评论不能为空', BusinessStatus.PARAMS_ERROR.code)
        const { pictureId, parentId, submissionKey } = dto
        const result = await this.prisma.$transaction(async tx => {
            const picture = await this.lockPicture(tx, pictureId)
            if (submissionKey) {
                const existing = await tx.picture_comment.findFirst({
                    where: { pictureId, userId, submissionKey, isDelete: { in: [0, 1] } }
                })
                if (existing) {
                    if (existing.content !== content || existing.parentId !== (parentId ?? null)) {
                        throw new BusinessException('请重新提交评论', BusinessStatus.PARAMS_ERROR.code)
                    }
                    return { comment: { id: existing.id }, message: null }
                }
            }
            let recipient = picture.userId
            if (parentId) {
                if (picture.userId !== userId) {
                    throw new BusinessException('只有图片作者可以回复评论', BusinessStatus.NOT_AUTH_ERROR.code)
                }
                const parent = await tx.picture_comment.findFirst({
                    where: { id: parentId, pictureId, parentId: null, ...visible },
                    select: { userId: true }
                })
                if (!parent) throw unavailable()
                recipient = parent.userId
            }
            const comment = await tx.picture_comment.create({
                data: { pictureId, userId, parentId, content, submissionKey },
                select: { id: true }
            })
            const message =
                recipient !== userId
                    ? await this.messages.createPictureCommentMessage(tx, {
                          userId: recipient,
                          pictureId,
                          commentId: comment.id,
                          isReply: Boolean(parentId)
                      })
                    : null
            return { comment, message }
        })
        if (result.message) this.messages.emitMessage(result.message)
        return result.comment
    }

    async remove(id: string, userId: string) {
        return this.changeComment(id, async (tx, comment) => {
            if (comment.userId !== userId) {
                throw new BusinessException('只能删除自己的评论', BusinessStatus.NOT_AUTH_ERROR.code)
            }
            await this.updateThread(tx, comment, { isDelete: 1 })
        })
    }

    async hide(id: string) {
        return this.changeComment(id, (tx, comment) => this.updateThread(tx, comment, { hidden: true }), true)
    }

    async report(id: string, userId: string) {
        return this.changeComment(id, async (tx, comment) => {
            if (comment.userId === userId) {
                throw new BusinessException('无法举报自己的评论', BusinessStatus.PARAMS_ERROR.code)
            }
            const reports = await tx.picture_comment_report.createMany({
                data: [{ commentId: id, userId }],
                skipDuplicates: true
            })
            if (reports.count) {
                await tx.picture_comment.update({ where: { id }, data: { reportCount: { increment: 1 } } })
            }
        })
    }

    async reports({ current = 1, pageSize = 20 }: CommentPageDto) {
        const where = { ...visible, reportCount: { gt: 0 } }
        return this.prisma.$transaction(async tx => {
            const total = await tx.picture_comment.count({ where })
            const rows = await tx.picture_comment.findMany({
                where,
                orderBy: [{ reportCount: 'desc' }, { createTime: 'desc' }, { id: 'desc' }],
                skip: (current - 1) * pageSize,
                take: pageSize,
                select: { ...commentFields, reportCount: true }
            })
            const authors = await this.loadAuthors(tx, rows)
            return {
                list: rows.map(row => ({ ...row, userName: authors.get(row.userId)?.userName || '图库用户' })),
                total
            }
        })
    }

    private async loadAuthors(tx: Tx, rows: { userId: string }[]) {
        const ids = [...new Set(rows.map(row => row.userId))]
        const users = ids.length
            ? await tx.user.findMany({
                  where: { id: { in: ids }, isDelete: 0 },
                  select: { id: true, userName: true, userAvatar: true }
              })
            : []
        return new Map(users.map(user => [user.id, user] as const))
    }

    // All comment mutations for a picture take this row lock before reading the thread.
    private async lockPicture(tx: Tx, id: string, moderation = false) {
        const [picture] = await tx.$queryRaw<
            {
                userId: string
                spaceId: string | null
                reviewStatus: number
                isDelete: number
            }[]
        >`SELECT userId, spaceId, reviewStatus, isDelete FROM picture WHERE id = ${id} FOR UPDATE`
        if (
            !picture ||
            (!moderation &&
                (picture.isDelete !== 0 || picture.spaceId !== null || picture.reviewStatus !== ReviewStatus.PASS))
        ) {
            throw unavailable()
        }
        return picture
    }

    private async changeComment(
        id: string,
        fn: (tx: Tx, comment: picture_comment) => Promise<unknown>,
        moderation = false
    ) {
        const source = await this.prisma.picture_comment.findFirst({
            where: { id, ...visible },
            select: { pictureId: true }
        })
        if (!source) throw unavailable()
        return this.prisma.$transaction(async tx => {
            await this.lockPicture(tx, source.pictureId, moderation)
            const comment = await tx.picture_comment.findFirst({
                where: { id, pictureId: source.pictureId, ...visible }
            })
            if (!comment) throw unavailable()
            await fn(tx, comment)
            return true
        })
    }

    private async updateThread(tx: Tx, comment: picture_comment, data: { isDelete?: number; hidden?: boolean }) {
        const scope = comment.parentId ? { id: comment.id } : { OR: [{ id: comment.id }, { parentId: comment.id }] }
        await tx.picture_comment.updateMany({ where: { pictureId: comment.pictureId, ...scope }, data })
    }
}
