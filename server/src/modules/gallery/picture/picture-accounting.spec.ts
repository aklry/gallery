import { randomUUID } from 'node:crypto'
import { PrismaClient, UserActionStatus } from '@prisma/client'
import type { Request } from 'express'
import { PictureService } from './picture.service'
import { PictureCollectionService } from '../collection/picture-collection.service'
import { PictureLikeService } from '../like/picture-like.service'
import { ResponseService } from '@core/response/response.service'
import { AnalyzeService } from '@tools/analyze/analyze.service'
import { UserRole } from '@identity/user/enum/user'

// Supply a dedicated MySQL database initialized with the project's Prisma schema.
const url = process.env.GALLERY_TEST_DATABASE_URL
;(url ? describe : describe.skip)('gallery accounting (MySQL)', () => {
    const db = url ? new PrismaClient({ datasourceUrl: url }) : undefined
    const user = { id: randomUUID(), userRole: UserRole.ADMIN }
    const req = { session: { user } } as unknown as Request
    const spaceId = randomUUID()
    const mb = 1024n * 1024n
    const oss = { uploadFile: jest.fn(), discardUploads: jest.fn() }
    const service = new PictureService(
        db as never,
        oss as never,
        { clear: jest.fn() } as never,
        null,
        null,
        null,
        null,
        null,
        null,
        null
    )
    const file = (size: bigint) => ({
        url: 'https://example.com/test.jpg',
        filename: 'test',
        fileSize: size,
        picScale: 1,
        width: 1,
        height: 1,
        color: '#ffffff',
        format: 'jpg',
        thumbnailUrl: 'https://example.com/thumb.jpg'
    })
    const upload = (size: bigint, id?: string) => {
        oss.uploadFile.mockResolvedValueOnce(file(size))
        return service.uploadFile('https://example.com/test.jpg', req, { spaceId, id } as never)
    }
    const space = () => db.space.findUniqueOrThrow({ where: { id: spaceId } })

    beforeAll(async () => {
        await db.space.create({ data: { id: spaceId, userId: user.id, maxSize: 2n * mb, maxCount: 2n } })
        jest.spyOn(service, 'checkPictureAuth').mockResolvedValue(undefined)
    })
    afterAll(async () => {
        const pictures = await db.picture.findMany({ where: { spaceId }, select: { id: true } })
        await db.picture_tag.deleteMany({ where: { pictureId: { in: pictures.map(p => p.id) } } })
        await db.tag.deleteMany({ where: { userId: user.id } })
        await db.picture_like.deleteMany({ where: { userId: user.id } })
        await db.picture_favorite.deleteMany({ where: { userId: user.id } })
        await db.picture.deleteMany({ where: { spaceId } })
        await db.space.deleteMany({ where: { id: spaceId } })
        await db.$disconnect()
    })

    it('enforces byte and count limits across uploads, replacements and batch deletion', async () => {
        const first = await upload(mb)
        await expect(upload(2n * mb)).rejects.toThrow('空间剩余容量不足')
        const contenders = await Promise.allSettled([upload(mb), upload(mb)])
        expect(contenders.filter(row => row.status === 'fulfilled')).toHaveLength(1)
        await upload(mb / 2n, first.id)
        expect(await space()).toMatchObject({ totalCount: 2n, totalSize: mb + mb / 2n })
        const pictures = await db.picture.findMany({ where: { spaceId } })
        await service.deletePictureByIds({ ids: pictures.map(p => p.id) }, req)
        expect(await space()).toMatchObject({ totalCount: 0n, totalSize: 0n })
        expect(await db.picture.count({ where: { spaceId, isDelete: 0 } })).toBe(0)
    })

    it('accounts for a complete batch and rolls back batches exceeding capacity', async () => {
        await expect(service.setPicture([file(mb), file(2n * mb)] as never, spaceId, req)).rejects.toThrow(
            '空间剩余容量不足'
        )
        expect(await space()).toMatchObject({ totalCount: 0n, totalSize: 0n })
        await service.setPicture([file(mb), file(mb)] as never, spaceId, req)
        expect(await space()).toMatchObject({ totalCount: 2n, totalSize: 2n * mb })
        const pictures = await db.picture.findMany({ where: { spaceId, isDelete: 0 } })
        expect(pictures).toHaveLength(2)
        await service.deletePictureByIds({ ids: pictures.map(p => p.id) }, req)
        expect(await space()).toMatchObject({ totalCount: 0n, totalSize: 0n })
    })

    it('counts concurrent like and favorite transitions once and excludes deleted rows from statistics', async () => {
        const { id } = await upload(mb)
        await db.picture.update({ where: { id }, data: { likeNumber: null, collectionNumber: null } })
        const likes = new PictureLikeService(new ResponseService(), db as never)
        const favorites = new PictureCollectionService(new ResponseService(), db as never)
        for (const status of [UserActionStatus.ACTIVE, UserActionStatus.CANCELLED, UserActionStatus.ACTIVE]) {
            const dto = { pictureId: id, status }
            await Promise.all([
                likes.likePicture(dto, req),
                likes.likePicture(dto, req),
                favorites.favoritePictureCollection(dto, req),
                favorites.favoritePictureCollection(dto, req)
            ])
            const expected = status === UserActionStatus.ACTIVE ? 1 : 0
            expect(await db.picture.findUnique({ where: { id } })).toMatchObject({
                likeNumber: expected,
                collectionNumber: expected
            })
            const where = { pictureId: id, userId: user.id, isDelete: 0 }
            expect(await db.picture_like.count({ where })).toBe(expected)
            expect(await db.picture_favorite.count({ where })).toBe(expected)
        }
        const stats = new AnalyzeService({ getById: space, checkSpacePermission: jest.fn() } as never, db as never)
        const scope = { spaceId, userId: user.id, timeDimension: 'day' }
        const sizes = await stats.getSpaceSizeAnalyze(scope, user as never)
        expect(sizes.map(row => row.count)).toEqual([0, 0, 0, 1])
        expect(await stats.getSpaceUserAnalyze(scope, user as never)).toMatchObject([{ count: 1 }])
        await service.delete({ id }, req)
        expect(await stats.getSpaceUserAnalyze(scope, user as never)).toEqual([])
        expect(await space()).toMatchObject({ totalCount: 0n, totalSize: 0n })
    })
})
