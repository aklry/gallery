import { createApp, h, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { expect, it } from 'vitest'
import { routes } from '@/router/routes'
import { AppRoutePath } from '@/router/paths'
// Load the lazy page alongside the suite so navigation measures rendering, not module transformation.
import './ai-create.vue'
import usePictureStore from '@/store/modules/picture'

it('shows only upload tabs on the upload page and opens the space AI entry directly in the generator', async () => {
    const pages = routes
        .flatMap(record => record.children ?? [])
        .filter(record => record.name === 'add-picture' || record.name === 'ai-create')
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', children: pages }] })
    await router.push(AppRoutePath.PictureAdd)
    const app = createApp({ render: () => h(RouterView) })
    const pinia = createPinia()
    app.use(pinia)
    usePictureStore(pinia).tag_category_loaded = true
    app.use(router)
    const container = document.body.appendChild(document.createElement('div'))
    try {
        app.mount(container)
        await nextTick()
        const tabs = Array.from(container.querySelectorAll('[role="tab"]'), tab => tab.textContent?.trim())
        expect(tabs).toEqual(['文件上传', '网络 URL 导入'])
        expect(container.textContent).not.toContain('开始生成')
        await router.push({ path: AppRoutePath.AiCreate, query: { spaceId: 'fixture' } })
        await nextTick()
        expect(container.querySelector('h2')?.textContent?.trim()).toBe('AI 创作')
        expect(container.querySelector('textarea')).toBeTruthy()
        expect(container.textContent).toContain('开始生成')
        expect(container.textContent).not.toContain('拖拽或点击上传图片')
        expect(router.currentRoute.value.query.spaceId).toBe('fixture')
    } finally {
        app.unmount()
        container.remove()
    }
})
