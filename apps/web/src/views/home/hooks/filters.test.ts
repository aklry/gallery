import { createApp, h, ref } from 'vue'
import { beforeEach, expect, it, vi } from 'vitest'
import useHomeHooks from './index'
import { pictureControllerGetPictureByPageVoV1, pictureControllerRecommendPicturesV1 } from '@/api/picture'

vi.mock('vue-router', () => ({ useRouter: () => ({}) }))
vi.mock('@/services', () => ({ default: { isCancel: () => false } }))
vi.mock('@/api/picture', () => ({
    pictureControllerGetPictureByPageVoV1: vi.fn(),
    pictureControllerRecommendPicturesV1: vi.fn()
}))

beforeEach(() => vi.clearAllMocks())

const mountHome = () => {
    let home!: ReturnType<typeof useHomeHooks>
    const app = createApp({
        setup() {
            home = useHomeHooks(ref(null), ref(null))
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

        home.changeTabs('海报')
        home.changeTags(['日落', '海边'])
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

        home.changeTabs('all')
        home.changeTags([])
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
        home.changeTabs('海报')
        home.changeTags(['日落', '海边'])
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
