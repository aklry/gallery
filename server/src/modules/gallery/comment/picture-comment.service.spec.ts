import { PictureCommentService } from './picture-comment.service'

describe('PictureCommentService', () => {
    const publicPicture = { userId: 'author', spaceId: null, reviewStatus: 1, isDelete: 0 }
    const parent = { id: 'root', pictureId: 'pic', userId: 'visitor', parentId: null }
    const input = { pictureId: 'pic', content: '  好看  ' }

    function setup() {
        const tx = {
            $queryRaw: jest.fn().mockResolvedValue([publicPicture]),
            picture: { findFirst: jest.fn().mockResolvedValue({ id: 'pic' }) },
            picture_comment: {
                findFirst: jest.fn().mockResolvedValue(parent),
                create: jest.fn().mockResolvedValue({ id: 'new' }),
                update: jest.fn(),
                updateMany: jest.fn(),
                count: jest.fn(),
                findMany: jest.fn()
            },
            picture_comment_report: { createMany: jest.fn() },
            user: { findMany: jest.fn().mockResolvedValue([]) }
        }
        const prisma = { picture_comment: tx.picture_comment, $transaction: jest.fn(fn => fn(tx)) }
        const messages = {
            createPictureCommentMessage: jest.fn().mockResolvedValue({ id: 'notice' }),
            emitMessage: jest.fn()
        }
        return { tx, messages, service: new PictureCommentService(prisma as any, messages as any) }
    }

    it.each([{ spaceId: 'team' }, { reviewStatus: 0 }, { reviewStatus: 2 }, { isDelete: 1 }])(
        'prevents posting on an unavailable picture %j',
        async patch => {
            const { tx, service } = setup()
            tx.$queryRaw.mockResolvedValue([{ ...publicPicture, ...patch }])
            await expect(service.create(input, 'visitor')).rejects.toThrow()
            expect(tx.picture_comment.create).not.toHaveBeenCalled()
        }
    )

    it('refuses a reply from another visitor and replies to a missing or mismatched root', async () => {
        const { tx, service } = setup()
        const reply = { ...input, parentId: 'root' }
        await expect(service.create(reply, 'other')).rejects.toThrow()
        tx.picture_comment.findFirst.mockResolvedValue(null)
        await expect(service.create(reply, 'author')).rejects.toThrow()
        expect(tx.picture_comment.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'root', pictureId: 'pic', parentId: null, hidden: false, isDelete: 0 }
            })
        )
        expect(tx.picture_comment.create).not.toHaveBeenCalled()
    })

    it('notifies the root commenter about the author reply in the same transaction', async () => {
        const { service, messages, tx } = setup()
        await service.create({ ...input, parentId: 'root' }, 'author')
        expect(messages.createPictureCommentMessage).toHaveBeenCalledWith(tx, {
            pictureId: 'pic',
            commentId: 'new',
            userId: 'visitor',
            isReply: true
        })
        expect(messages.emitMessage).toHaveBeenCalledWith({ id: 'notice' })
    })

    it('reuses the existing comment for an identical retry without another notification', async () => {
        const { service, messages, tx } = setup()
        tx.picture_comment.findFirst.mockResolvedValue({ ...parent, content: '好看' })
        await expect(service.create({ ...input, submissionKey: 'retry' }, 'visitor')).resolves.toEqual({ id: 'root' })
        expect(tx.picture_comment.create).not.toHaveBeenCalled()
        expect(messages.createPictureCommentMessage).not.toHaveBeenCalled()
    })

    it('requires ownership for deletion and removes replies along with the root', async () => {
        const { service, tx } = setup()
        await expect(service.remove('root', 'author')).rejects.toThrow()
        expect(tx.picture_comment.updateMany).not.toHaveBeenCalled()
        await service.remove('root', 'visitor')
        expect(tx.picture_comment.updateMany).toHaveBeenCalledWith({
            where: { pictureId: 'pic', OR: [{ id: 'root' }, { parentId: 'root' }] },
            data: { isDelete: 1 }
        })
    })

    it('hides the whole reported thread without exposing its replies', async () => {
        const { service, tx } = setup()
        await service.hide('root')
        expect(tx.picture_comment.updateMany).toHaveBeenCalledWith({
            where: { pictureId: 'pic', OR: [{ id: 'root' }, { parentId: 'root' }] },
            data: { hidden: true }
        })
    })

    it('increments the report count only once per reporter', async () => {
        const { service, tx } = setup()
        tx.picture_comment_report.createMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 })
        await service.report('root', 'reader')
        await service.report('root', 'reader')
        expect(tx.picture_comment.update).toHaveBeenCalledTimes(1)
        expect(tx.picture_comment_report.createMany).toHaveBeenCalledWith({
            data: [{ commentId: 'root', userId: 'reader' }],
            skipDuplicates: true
        })
    })

    it('opens the page containing the root of a reply selected from a notification', async () => {
        const { service, tx } = setup()
        tx.picture_comment.findFirst.mockResolvedValueOnce({ parentId: 'root' }).mockResolvedValueOnce(parent)
        tx.picture_comment.count.mockResolvedValueOnce(42).mockResolvedValueOnce(37).mockResolvedValueOnce(51)
        tx.picture_comment.findMany.mockResolvedValueOnce([parent]).mockResolvedValueOnce([])
        const page = await service.list({ pictureId: 'pic', commentId: 'reply', pageSize: 10 })
        expect(page.commentCount).toBe(51)
        expect(page.current).toBe(4)
        expect(tx.picture_comment.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 30, take: 10 }))
    })
})
