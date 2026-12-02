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
                v-for="item in tabbar.list"
                :key="item.pagePath"
                :name="item.pagePath"
                :title="item.text"
                :custom-class="item.raisedLabel ? 'app-tabbar__item app-tabbar__item--raised' : 'app-tabbar__item'"
            >
                <template #icon="{ active }">
                    <button
                        v-if="item.raisedLabel"
                        class="app-tabbar__raised"
                        :class="{ 'app-tabbar__raised--active': active }"
                        :aria-label="item.raisedLabel"
                        hover-class="app-tabbar__raised--pressed"
                        :hover-start-time="0"
                        :hover-stay-time="80"
                    >
                        <view class="app-tabbar__plus" />
                    </button>
                    <image v-else class="app-tabbar__icon-image" :src="resolveIcon(item, active)" mode="aspectFit" />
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

const activeName = computed(() => tabbar.value.list[props.current]?.pagePath || '/pages/index/index')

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
    --tabbar-raised-bg: #087b5b;
    --tabbar-raised-active: #065b44;
    --tabbar-raised-ink: #ffffff;
    --tabbar-raised-border: #ffffff;

    :deep(.app-tabbar__body.wd-tabbar) {
        background: var(--tabbar-bg) !important;
        backdrop-filter: blur(20rpx);
        box-shadow: var(--tabbar-shadow);
        overflow: visible;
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

    :deep(.app-tabbar__item--raised.wd-tabbar-item) {
        position: relative;
        z-index: 1;
        padding-top: 0;
        padding-bottom: 0;
    }

    :deep(.app-tabbar__raised) {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 96rpx;
        height: 96rpx;
        min-width: 44px;
        min-height: 44px;
        padding: 0;
        margin: 0;
        border: 5rpx solid var(--tabbar-raised-border);
        border-radius: 50%;
        background: var(--tabbar-raised-bg);
        color: var(--tabbar-raised-ink);
        box-shadow: 0 8rpx 22rpx rgb(10 110 80 / 26%);
        transform: translateY(-30rpx);
    }

    :deep(.app-tabbar__raised::after) {
        border: 0;
    }

    :deep(.app-tabbar__raised--pressed) {
        transform: translateY(-28rpx) scale(0.94);
    }

    :deep(.app-tabbar__raised--active) {
        background: var(--tabbar-raised-active);
    }

    :deep(.app-tabbar__plus) {
        position: relative;
        width: 34rpx;
        height: 34rpx;
    }

    :deep(.app-tabbar__plus::before),
    :deep(.app-tabbar__plus::after) {
        content: '';
        position: absolute;
        top: 50%;
        left: 50%;
        width: 34rpx;
        height: 5rpx;
        border-radius: 4rpx;
        background: currentColor;
        transform: translate(-50%, -50%);
    }

    :deep(.app-tabbar__plus::after) {
        transform: translate(-50%, -50%) rotate(90deg);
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
    --tabbar-raised-bg: #34d399;
    --tabbar-raised-active: #6ee7b7;
    --tabbar-raised-ink: #063f31;
    --tabbar-raised-border: #121722;
}
</style>
