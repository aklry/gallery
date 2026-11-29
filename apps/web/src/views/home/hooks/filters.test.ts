import { createApp, h, ref } from 'vue'
import { expect, it, vi } from 'vitest'
import useHomeHooks from './index'
import { pictureControllerGetPictureByPageVoV1, pictureControllerRecommendPicturesV1 } from '@/api/picture'

vi.mock('vue-router', () => ({ useRouter: () => ({}) }))
vi.mock('@/services', () => ({ default: { isCancel: () => false } }))
vi.mock('@/api/picture', () => ({
    pictureControllerGetPictureByPageVoV1: vi.fn(),
    pictureControllerRecommendPicturesV1: vi.fn()
}))

it('keeps the category and all selected tags on later pages and returns to recommendations when cleared', async () => {
    let home!: ReturnType<typeof useHomeHooks>
    const app = createApp({
        setup() {
            home = useHomeHooks(ref(null), ref(null))
            return () => h('div')
        }
    })
    app.mount(document.createElement('div'))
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
