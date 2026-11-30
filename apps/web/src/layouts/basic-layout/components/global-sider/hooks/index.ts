import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { AppRoutePath } from '@/router/paths'

export const useGlobalSider = () => {
    const router = useRouter()
    const current = ref<string[]>([AppRoutePath.Home])

    const handleClick = (key: string) => {
        const route = router.currentRoute.value
        const spaceId = route.name === 'space-detail' ? route.params.id : route.query.spaceId
        const query = key === AppRoutePath.AiCreate && typeof spaceId === 'string' ? { spaceId } : undefined
        router.push({ path: key, query })
    }

    router.afterEach((to, _from) => {
        const path = to.path
        if (path.startsWith(AppRoutePath.SpaceRoot) && path !== AppRoutePath.SpaceAdmin) {
            current.value = [AppRoutePath.SpaceUser]
        } else {
            current.value = [path]
        }
    })

    watch(
        () => router.currentRoute.value,
        newVal => {
            current.value = [newVal.path]
        },
        {
            immediate: true
        }
    )

    return { handleClick, current }
}
