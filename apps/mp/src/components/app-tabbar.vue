<template>
    <view class="app-tabbar" :class="`app-tabbar--${theme}`">
        <wd-tabbar
            fixed
            placeholder
            safe-area-inset-bottom
            :bordered="false"
            :model-value="activeName"
            custom-class="app-tabbar__body"
            :active-color="tabbar.selectedColor"
            :inactive-color="tabbar.color"
            @change="handleTabbarChange"
        >
            <wd-tabbar-item
                :name="homeItem.pagePath"
                :title="homeItem.text"
                custom-class="app-tabbar__item app-tabbar__item--home"
            >
                <template #icon="{ active }">
                    <image class="app-tabbar__icon-image" :src="resolveIcon(homeItem, active)" mode="aspectFit" />
                </template>
            </wd-tabbar-item>

            <wd-tabbar-item
                :name="profileItem.pagePath"
                :title="profileItem.text"
                custom-class="app-tabbar__item app-tabbar__item--user"
            >
                <template #icon="{ active }">
                    <image class="app-tabbar__icon-image" :src="resolveIcon(profileItem, active)" mode="aspectFit" />
                </template>
            </wd-tabbar-item>
        </wd-tabbar>
    </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
    createAppTabBarConfig,
    normalizeAppTabBarTheme,
    type AppTabBarItem,
    type AppTabBarOpenType
} from '@/config/tabbar'

const props = defineProps<{
    current: number
}>()

const theme = ref<'light' | 'dark'>('light')

function syncTheme() {
    try {
        theme.value = normalizeAppTabBarTheme(uni.getSystemInfoSync().theme)
    } catch {
        theme.value = 'light'
    }
}

function hideHomeButton() {
    try {
        if (typeof uni.hideHomeButton === 'function') {
            uni.hideHomeButton()
        }
    } catch {
        // Ignore unsupported platforms.
    }
}

function hideNativeTabBar() {
    try {
        if (typeof uni.hideTabBar === 'function') {
            uni.hideTabBar({
                animation: false
            })
        }
    } catch {
        // Ignore unsupported platforms.
    }
}

function resolveIcon(item: AppTabBarItem, active: boolean) {
    if (active && item.selectedIconPath) {
        return item.selectedIconPath
    }

    return item.iconPath || ''
}

function openWithType(openType: AppTabBarOpenType | undefined, url: string) {
    switch (openType) {
        case 'navigate':
            uni.navigateTo({
                url
            })
            break
        case 'redirect':
            uni.redirectTo({
                url
            })
            break
        case 'switchTab':
            uni.switchTab({
                url
            })
            break
        case 'navigateBack':
            uni.navigateBack({
                delta: 1
            })
            break
        case 'reLaunch':
        default:
            uni.reLaunch({
                url
            })
            break
    }
}

function openTabBarItem(item: AppTabBarItem) {
    if (!item.pagePath) {
        return
    }

    openWithType(item.openType, item.pagePath)
}

function handleTabbarChange({ value }: { value: string | number }) {
    const item = tabbar.value.list.find(entry => entry.pagePath === value)

    if (!item) {
        return
    }

    if (item.pagePath === activeName.value) {
        return
    }

    openTabBarItem(item)
}

syncTheme()

const tabbar = computed(() => createAppTabBarConfig(theme.value))

const homeItem = computed<AppTabBarItem>(() => tabbar.value.list[0] ?? { pagePath: '/pages/index/index', text: '首页' })
const profileItem = computed<AppTabBarItem>(
    () => tabbar.value.list[1] ?? { pagePath: '/pages/user/index', text: '我的' }
)

const activeItem = computed(() => {
    const currentItem = tabbar.value.list[props.current]

    if (currentItem) {
        return currentItem
    }

    return homeItem.value
})

const activeName = computed(() => activeItem.value.pagePath)

onMounted(() => {
    hideHomeButton()
    hideNativeTabBar()

    try {
        uni.onThemeChange(({ theme: nextTheme }: { theme: string }) => {
            theme.value = normalizeAppTabBarTheme(nextTheme)
        })
    } catch {
        // Ignore unsupported platforms.
    }
})
</script>

<style lang="scss" scoped>
.app-tabbar {
    --tabbar-shadow: 0 -8rpx 30rpx rgb(15 23 42 / 8%);
    --tabbar-border: rgb(148 163 184 / 20%);
    --tabbar-bg: rgb(255 255 255 / 92%);

    :deep(.app-tabbar__body.wd-tabbar) {
        background: var(--tabbar-bg) !important;
        backdrop-filter: blur(20rpx);
        box-shadow: var(--tabbar-shadow);
        overflow: visible;
        position: relative;
    }

    :deep(.app-tabbar__body.wd-tabbar::before) {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 1rpx;
        background: var(--tabbar-border);
        transform: scaleY(0.5);
        transform-origin: center top;
    }

    :deep(.app-tabbar__item.wd-tabbar-item) {
        padding: 12rpx 0 10rpx;
        overflow: visible;
    }

    :deep(.app-tabbar__item .wd-tabbar-item__body) {
        overflow: visible;
    }

    :deep(.app-tabbar__item .wd-tabbar-item__body-title) {
        font-size: 22rpx;
        font-weight: 600;
        letter-spacing: 1rpx;
        line-height: 1.2;
        margin-top: 8rpx;
    }

    :deep(.app-tabbar__icon-image) {
        display: block;
        width: 46rpx;
        height: 46rpx;
    }
}

.app-tabbar--dark {
    --tabbar-shadow: 0 -12rpx 34rpx rgb(0 0 0 / 28%);
    --tabbar-border: rgb(148 163 184 / 18%);
    --tabbar-bg: rgb(18 23 34 / 94%);
}
</style>
