import { createWebHistory, createRouter } from 'vue-router'
import { routes } from './routes'
import ryRequest from '@/services'

const router = createRouter({
    history: createWebHistory(),
    routes
})

const DEFAULT_TITLE = '映刻'

router.beforeEach(() => {
    ryRequest.cancelOnRouteChange()
})

router.afterEach(to => {
    const title = to.meta.title as string | undefined
    document.title = title ? `${title} - ${DEFAULT_TITLE}` : DEFAULT_TITLE
})

export default router
