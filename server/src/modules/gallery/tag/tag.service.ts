import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { BusinessException } from '@shared/custom-exception'
import { BusinessStatus } from '@core/config'
import { AiService } from '@infra/ai/ai.service'
import { PrismaService } from '@core/prisma/prisma.service'
import { ReviewStatus } from '@gallery/picture/enum'

export function normalizeTagNames(names: string[]) {
    if (!Array.isArray(names) || names.some(name => typeof name !== 'string')) {
        throw new BusinessException('标签必须是文本列表', BusinessStatus.PARAMS_ERROR.code)
    }
    return [...new Set(names.map(name => name.trim()).filter(Boolean))]
}

export function matchAllTags(names: string[]): Prisma.pictureWhereInput[] {
    return normalizeTagNames(names).map(tagName => ({
        PictureTags: { some: { tag: { tagName } } }
    }))
}

@Injectable()
export class TagService {
    constructor(
        private readonly aiService: AiService,
        private readonly prisma: PrismaService
    ) {}

    async aiCreateTag(image: string) {
        const vocabulary = await this.getPictureTags()
        const suggestions = await this.aiService.generateTags(image, vocabulary)
        const tags = normalizeTagNames(
            suggestions.filter(name => typeof name === 'string' && name.length <= 128)
        ).slice(0, 3)
        if (!tags.length) {
            throw new BusinessException(BusinessStatus.AI_TAGS_EMPTY.message, BusinessStatus.AI_TAGS_EMPTY.code)
        }
        return tags
    }

    async getPictureTags(spaceId?: string, search = '') {
        const visible = Prisma.sql`(p.spaceId IS NULL AND p.reviewStatus = ${ReviewStatus.PASS})`
        const scope = spaceId ? Prisma.sql`(${visible} OR p.spaceId = ${spaceId})` : visible
        const rows = await this.prisma.$queryRaw<{ tagName: string }[]>`
            SELECT t.tagName FROM picture_tag pt
            JOIN picture p ON p.id = pt.pictureId
            JOIN tag t ON t.id = pt.tagId
            WHERE p.isDelete = 0 AND ${scope} AND LOCATE(${search.trim()}, t.tagName) > 0
            GROUP BY t.id, t.tagName
            ORDER BY SUM(p.spaceId IS NOT NULL) DESC, COUNT(*) DESC, t.tagName
            LIMIT 30
        `
        return rows.map(row => row.tagName)
    }

    async pictureTagData(tx: Prisma.TransactionClient, names: string[], userId: string) {
        const tags = normalizeTagNames(names)
        const serialized = JSON.stringify(tags)
        if ([...serialized].length > 512) {
            throw new BusinessException('标签总长度超过限制，请精简标签', BusinessStatus.PARAMS_ERROR.code)
        }
        if (!tags.length) return { tags: serialized, PictureTags: { deleteMany: {} } }
        await tx.tag.createMany({ data: tags.map(tagName => ({ tagName, userId })), skipDuplicates: true })
        const rows = await tx.tag.findMany({ where: { tagName: { in: tags } }, select: { id: true } })
        return {
            tags: serialized,
            PictureTags: { deleteMany: {}, createMany: { data: rows.map(row => ({ tagId: row.id })) } }
        }
    }
}
