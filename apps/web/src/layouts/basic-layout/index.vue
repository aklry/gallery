<template>
    <div class="layout flex h-[100vh] overflow-hidden">
        <global-sider />
        <a-layout class="h-full min-w-0 flex-1">
            <a-layout-content class="content min-w-0">
                <router-view v-slot="{ Component, route }">
                    <KeepAlive
                        :include="route.name === 'home' || route.name === 'picture-detail' ? ['GalleryHome'] : []"
                    >
                        <component :is="Component" />
                    </KeepAlive>
                </router-view>
            </a-layout-content>
            <a-layout-footer>
                <global-footer />
            </a-layout-footer>
        </a-layout>
    </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useUserStore } from '@/store/modules/user'
import GlobalFooter from './components/global-footer/index.vue'
import GlobalSider from './components/global-sider/index.vue'
import { useMessageStream } from '@/hooks/useMessageStream'
import { shouldWarmupLoginUser } from './login-warmup'

const userStore = useUserStore()

onMounted(() => {
    if (shouldWarmupLoginUser(userStore.loginUser)) {
        void userStore.fetchLoginUser()
    }
})

useMessageStream()
</script>

<style lang="scss" scoped>
@use './css/index' as *;
</style>
