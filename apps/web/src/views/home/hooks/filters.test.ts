import { createApp, h, ref } from 'vue'
import { beforeEach, expect, it, vi } from 'vitest'
import useHomeHooks from './index'
import { pictureControllerGetPictureByPageVoV1, pictureControllerRecommendPicturesV1 } from '@/api/picture'

vi.mock('@/services', () => ({ default: { isCancel: () => false } }))
vi.mock('@/api/picture', () => ({
    pictureControllerGetPictureByPageVoV1: vi.fn(),
    pictureControllerRecommendPicturesV1: vi.fn()
}))

beforeEach(() => vi.clearAllMocks())

const mountHome = (container: HTMLDivElement | null = null) => {
    let home!: ReturnType<typeof useHomeHooks>
    const app = createApp({
        setup() {
            home = useHomeHooks(ref(container), ref(null))
            return () => h('div')
        }
    })
    app.mount(document.createElement('div'))
    return { app, home }
}

it('keeps the category and all selected tags on later pages and returns to recommendations when cleared', async () => {
    const { app, home } = mountHome()
    try {
        const filtered = vi.mocked(pictureControllerGetPictureByPageVoV1)
        filtered.mockImplementation(
            async params =>
                ({
                    data: { list: [{ id: params.current }], total: 2 }
                }) as API.ShowPictureVo
        )
        vi.mocked(pictureControllerRecommendPicturesV1).mockResolvedValue({
            code: 1,
            message: '',
            timestamp: '',
            path: '/picture/recommend',
            data: { list: [], total: 0 }
        })

        await home.initializeHomeFeed({ category: '海报', tags: ['日落', '海边'] })
        await vi.waitFor(() => expect(home.dataList.value.map(p => p.id)).toEqual(['1']))
        await home.fetchData('2')
        expect(filtered).toHaveBeenLastCalledWith(
            expect.objectContaining({
                category: '海报',
                tags: ['日落', '海边'],
                current: '2'
            }),
            expect.anything()
        )
        expect(home.dataList.value.map(p => p.id)).toEqual(['1', '2'])
        expect(pictureControllerRecommendPicturesV1).not.toHaveBeenCalled()

        await home.initializeHomeFeed({})
        await vi.waitFor(() => expect(pictureControllerRecommendPicturesV1).toHaveBeenCalledOnce())
        expect(home.dataList.value).toEqual([])
    } finally {
        app.unmount()
    }
})

it('keeps filters when skipping a page containing only duplicate pictures', async () => {
    const { app, home } = mountHome()
    try {
        const filtered = vi.mocked(pictureControllerGetPictureByPageVoV1)
        filtered.mockImplementation(
            async ({ current }) =>
                ({ data: { list: [{ id: current === '3' ? 'b' : 'a' }], total: 3 } }) as API.ShowPictureVo
        )

        home.searchParams.pageSize = '1'
        await home.initializeHomeFeed({ category: '海报', tags: ['日落', '海边'] })
        await vi.waitFor(() => expect(home.dataList.value.map(p => p.id)).toEqual(['a']))
        await home.fetchData('2')

        expect(filtered.mock.calls.map(([params]) => [params.current, params.category, params.tags])).toEqual([
            ['1', '海报', ['日落', '海边']],
            ['2', '海报', ['日落', '海边']],
            ['3', '海报', ['日落', '海边']]
        ])
        expect(home.dataList.value.map(p => p.id)).toEqual(['a', 'b'])
        expect(home.searchParams.current).toBe('3')
        expect(home.noMore.value).toBe(true)
    } finally {
        app.unmount()
    }
})

it('fills a short viewport and retries a failed next page without losing earlier pictures', async () => {
    const container = document.createElement('div')
    Object.defineProperties(container, { clientHeight: { value: 800 }, scrollHeight: { value: 800 } })
    const { app, home } = mountHome(container)
    try {
        const api = vi.mocked(pictureControllerGetPictureByPageVoV1)
        const page = (id: string) => ({ data: { list: [{ id }], total: 2 } }) as API.ShowPictureVo
        api.mockResolvedValueOnce(page('a')).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(page('b'))
        home.searchParams.pageSize = '1'
        await home.initializeHomeFeed({ category: '海报' })
        await home.fillViewport()
        expect(home.failedPage.value).toBe('2')
        await home.fillViewport()
        expect(api).toHaveBeenCalledTimes(2)
        await home.fetchData(home.failedPage.value)
        await home.fillViewport()
        expect(api).toHaveBeenCalledTimes(3)
        expect(home.dataList.value.map(item => item.id)).toEqual(['a', 'b'])
        expect(home.noMore.value).toBe(true)

        api.mockRejectedValueOnce(new Error())
        await home.initializeHomeFeed({ searchText: '风景' })
        expect(home.failedPage.value).toBe('1')
        expect(home.dataList.value).toEqual([])
    } finally {
        app.unmount()
    }
})

it('uses the returned recommendation cursor and starts a new visit after expiry', async () => {
    const { app, home } = mountHome()
    try {
        const api = vi.mocked(pictureControllerRecommendPicturesV1)
        const response = (data: API.RecommendPicturePage) => ({ data }) as Awaited<ReturnType<typeof api>>
        const first = { list: [{ id: 'a' }] as API.ShowPictureModelVo[], total: 8, feedId: 'visit', nextCursor: 3 }
        api.mockResolvedValueOnce(response(first))
            .mockResolvedValueOnce(response({ ...first, expired: true, list: [], nextCursor: null }))
            .mockResolvedValueOnce(response({ ...first, feedId: 'new' }))
        await home.initializeHomeFeed({})
        await home.loadMore()
        expect(api.mock.calls[1][0]).toMatchObject({ cursor: 3, feedId: 'visit' })
        expect(home.expired.value).toBe(true)
        expect(home.dataList.value.map(p => p.id)).toEqual(['a'])
        await home.initializeHomeFeed({})
        expect(api.mock.calls[2][0].feedId).toBeUndefined()
        expect(home.feedId.value).toBe('new')
    } finally {
        app.unmount()
    }
})
