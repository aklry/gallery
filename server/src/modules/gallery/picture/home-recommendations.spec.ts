import type { Request } from 'express'
import { PictureService } from './picture.service'

const guest = { session: {}, sessionID: 'visitor' } as unknown as Request
const alice = { session: { user: { id: 'alice' } } } as unknown as Request

function setup() {
    const cache = new Map<string, unknown>()
    const visible = new Set(['a', 'b', 'c', 'd', 'e', 'f'])
    const redis = {
        set: async (key: string, value: unknown) => cache.set(key, value),
        get: async (key: string) => cache.get(key)
    }
    const db = {
        picture: {
            findMany: jest.fn(async ({ where }) => {
                expect(where).toMatchObject({ reviewStatus: 1, spaceId: null, isDelete: 0 })
                return where.id.in
                    .filter(id => visible.has(id))
                    .reverse()
                    .map(id => ({ id }))
            })
        },
        recommendation_exposure: { createMany: jest.fn() }
    }
    const service = new PictureService(db as never, null, null, null, null, null, null, redis as never, null, null)
    const rank = jest.spyOn(service as any, 'rankHomeFeed').mockResolvedValue({
        ids: [...visible],
        strategy: 'home-v2',
        cohort: 'guest'
    })
    return { service, rank, visible, db, cache }
}

it('pins each visit to an immutable ranking and fills visibility gaps using the scanned offset', async () => {
    const { service, visible, rank, cache } = setup()
    const first = await service.recommendPictures({ current: '1', pageSize: '2' }, guest)
    expect(first.list.map(p => p.id)).toEqual(['a', 'b'])
    const secondVisitor = await service.recommendPictures({ current: '1', pageSize: '2' }, guest)
    expect(secondVisitor.feedId).not.toBe(first.feedId)
    expect(rank).toHaveBeenCalledTimes(1)
    for (const key of cache.keys()) if (key.endsWith(':latest')) cache.delete(key)
    rank.mockResolvedValue({ ids: ['e'], strategy: 'home-v2', cohort: 'guest' })
    await service.recommendPictures({ current: '1', pageSize: '2' }, guest)
    visible.delete('c')
    const next = { current: '2', pageSize: '2', feedId: first.feedId, cursor: first.nextCursor }
    const page = await service.recommendPictures(next, guest)
    expect(page.list.map(p => p.id)).toEqual(['d', 'e'])
    expect(await service.recommendPictures(next, guest)).toEqual(page)
    expect(page.nextCursor).toBe(5)
    const end = await service.recommendPictures({ ...next, cursor: page.nextCursor }, guest)
    expect(end.list.map(p => p.id)).toEqual(['f'])
    expect(end.nextCursor).toBeNull()
    expect((await service.recommendPictures(next, alice)).expired).toBe(true)
    cache.clear()
    expect((await service.recommendPictures(next, guest)).expired).toBe(true)
    expect(rank).toHaveBeenCalledTimes(2)
})

it('only records ranked IDs for the matching audience and uses idempotent inserts', async () => {
    const { service, db } = setup()
    const { feedId } = await service.recommendPictures({ current: '1', pageSize: '2' }, guest)
    const body = { feedId, pictureIds: ['a', 'a', 'unknown'] }
    await service.recordRecommendationExposures(body, alice)
    expect(db.recommendation_exposure.createMany).not.toHaveBeenCalled()
    await service.recordRecommendationExposures(body, guest)
    expect(db.recommendation_exposure.createMany).toHaveBeenCalledWith({
        data: [{ feedId, pictureId: 'a', strategy: 'home-v2', cohort: 'guest', userId: null }],
        skipDuplicates: true
    })
})

it('moves a different author and theme forward without dropping any candidates', () => {
    const { service } = setup()
    const candidates = [
        { id: 1, userId: 'A', tags: '["sea"]' },
        { id: 2, userId: 'A', tags: '["sea"]' },
        { id: 3, userId: 'B', tags: '["sea"]' },
        { id: 4, userId: 'C', tags: '["forest"]' }
    ]
    const ordered = service['diversifyFirstPage'](candidates)
    expect(ordered.slice(0, 2).map(item => item.id)).toEqual([1, 4])
    expect(ordered.map(item => item.id).sort()).toEqual([1, 2, 3, 4])
})

it('gives stronger interest evidence more weight than a single liked picture', () => {
    const { service } = setup()
    const now = new Date()
    const pictures = [
        { id: 'favorite-theme', category: 'sea', tags: '["blue"]', createTime: now },
        { id: 'popular', category: 'city', tags: '[]', downloadNumber: 100, createTime: now }
    ]
    const profile = {
        categoryWeights: { sea: 1 },
        tagWeights: { blue: 1 },
        colorWeights: {},
        formatWeights: {},
        scaleWeights: {},
        keywordWeights: {},
        recentPictureCount: 1,
        consumedPictureIds: new Set<string>()
    }
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
    try {
        expect(service['scoreCandidatesForProfile'](pictures, profile, 0.1)[0].id).toBe('popular')
        expect(service['scoreCandidatesForProfile'](pictures, profile, 1)[0].id).toBe('favorite-theme')
    } finally {
        random.mockRestore()
    }
})
