import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { message } from 'ant-design-vue'
import { useUserStore } from '@/store/modules/user'
import useAddPicture from './index'
import { tagControllerAiCreateTagV1 } from '@/api/tag'
import { pictureControllerEditPictureV1 } from '@/api/picture'

vi.mock('vue-router', () => ({
    useRoute: () => ({ query: { spaceId: 'team' } }),
    useRouter: () => ({ replace: vi.fn() })
}))
vi.mock('ant-design-vue', () => ({ message: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }))
vi.mock('@/api/tag', () => ({ tagControllerAiCreateTagV1: vi.fn() }))
vi.mock('@/api/picture', () => ({
    pictureControllerListPictureTagCategoryV1: vi.fn().mockResolvedValue({ data: { tagList: [], categoryList: [] } }),
    pictureControllerEditPictureV1: vi.fn().mockResolvedValue({ data: true })
}))

function mountPictureEditor() {
    let page!: ReturnType<typeof useAddPicture>
    const app = createApp({
        setup() {
            page = useAddPicture()
            return () => h('div')
        }
    })
    app.use(createPinia())
    app.mount(document.createElement('div'))
    return { app, page }
}

it('preserves manual tags through regeneration and saves only accepted suggestions', async () => {
    const { app, page } = mountPictureEditor()
    try {
        page.handleUploadSuccess({ id: 'photo', url: 'photo.jpg', filename: '海报' } as API.UploadPictureVoModel)
        page.pictureInfo.tags = ['春季上新']
        vi.mocked(tagControllerAiCreateTagV1).mockResolvedValueOnce({
            code: 1,
            data: ['海边', '日落']
        } as API.AiCreateTagVo)
        await page.handleGenerateTags()
        expect(page.pictureInfo.tags).toEqual(['春季上新'])
        page.acceptTag('海边')
        page.acceptTag('海边')
        expect(page.pendingTags.value).toEqual(['日落'])
        vi.mocked(tagControllerAiCreateTagV1).mockResolvedValueOnce({
            code: 1,
            data: ['海边', '沙滩']
        } as API.AiCreateTagVo)
        await page.handleGenerateTags()
        expect(page.pendingTags.value).toEqual(['沙滩'])
        await page.handleUpdatePicture()
        expect(pictureControllerEditPictureV1).toHaveBeenCalledWith(
            expect.objectContaining({ tags: ['春季上新', '海边'] })
        )
    } finally {
        app.unmount()
    }
})

it.each([
    ['user', 'AI 未返回可用标签，5 积分已退回'],
    ['admin', 'AI 未返回可用标签，本次未扣积分']
])('shows the correct empty-result notice for %s and clears stale suggestions', async (role, notice) => {
    const { app, page } = mountPictureEditor()
    try {
        const user = useUserStore()
        await user.setLoginUser({ ...user.loginUser, userRole: role })
        page.handleUploadSuccess({ id: 'photo', url: 'photo.jpg', filename: '海报' } as API.UploadPictureVoModel)
        page.pictureInfo.tags = ['手工标签']
        vi.mocked(tagControllerAiCreateTagV1)
            .mockResolvedValueOnce({ code: 1, data: ['海边'] } as API.AiCreateTagVo)
            .mockResolvedValueOnce({ code: 50004 } as API.AiCreateTagVo)
        await page.handleGenerateTags()
        expect(page.pendingTags.value).toEqual(['海边'])
        await page.handleGenerateTags()
        expect(message.info).toHaveBeenLastCalledWith(notice)
        expect(page.pendingTags.value).toEqual([])
        expect(page.pictureInfo.tags).toEqual(['手工标签'])
    } finally {
        app.unmount()
    }
})
