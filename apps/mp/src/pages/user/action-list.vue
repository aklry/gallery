<template>
    <view class="page">
        <view class="panel">
            <view class="panel__header">
                <view class="panel__title-block">
                    <text class="panel__title">{{ currentActionCopy.title }}</text>
                    <text class="panel__desc">{{ currentActionCopy.description }}</text>
                </view>
                <view class="panel__refresh" hover-class="panel__refresh--hover" @tap="handleRefreshActionList">
                    刷新
                </view>
            </view>

            <view class="tabs">
                <view
                    class="tab"
                    :class="{ 'tab--active': activeActionTab === 'likes' }"
                    @tap="handleActionTabChange('likes')"
                >
                    我的点赞
                </view>
                <view
                    class="tab"
                    :class="{ 'tab--active': activeActionTab === 'collections' }"
                    @tap="handleActionTabChange('collections')"
                >
                    我的收藏
                </view>
            </view>
        </view>

        <view v-if="currentActionState.loading && !currentActionState.initialized" class="state">
            <text class="state__title">正在加载...</text>
        </view>
        <view v-else-if="currentActionState.error && !currentActionState.initialized" class="state">
            <text class="state__title">加载失败</text>
            <text class="state__desc">{{ currentActionState.error }}</text>
            <view class="state__button" @tap="handleRefreshActionList">重新加载</view>
        </view>
        <view v-else-if="!currentActionState.list.length" class="state">
            <text class="state__title">{{ currentActionCopy.emptyTitle }}</text>
            <text class="state__desc">{{ currentActionCopy.emptyDescription }}</text>
        </view>
        <view v-else class="list">
            <view
                v-for="picture in currentActionState.list"
                :key="picture.id"
                class="card"
                hover-class="card--hover"
                @tap="previewActionPicture(picture)"
            >
                <image class="card__image" :src="getImageUrl(picture)" mode="aspectFill" lazy-load />
                <view class="card__content">
                    <text class="card__title">{{ getPictureTitle(picture) }}</text>
                    <text v-if="picture.introduction" class="card__desc">
                        {{ picture.introduction }}
                    </text>
                    <view class="card__meta">
                        <text v-if="picture.category" class="card__pill">{{ picture.category }}</text>
                        <text class="card__count">{{ formatCount(picture.likeNumber) }} 点赞</text>
                        <text class="card__count">{{ formatCount(picture.collectionNumber) }} 收藏</text>
                    </view>
                </view>
                <view
                    class="card__remove"
                    :class="{ 'card__remove--loading': isRemovingAction(picture.id) }"
                    @tap.stop="handleRemoveAction(picture.id)"
                >
                    {{ isRemovingAction(picture.id) ? '处理中' : currentActionCopy.removeText }}
                </view>
            </view>

            <view class="footer" hover-class="footer--hover" @tap="handleActionFooterTap">
                {{ currentActionFooterText }}
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import { favoritePicture, likePicture } from '@/api/interaction'
import { listPictures } from '@/api/picture'
import { getLoginUser } from '@/api/user'
import type { PictureItem, UserInfo } from '@/api/types'
import { RequestError } from '@/services/request'
import {
    createActionQuery,
    createActionTabState,
    getActionCopy,
    getActionFooterText,
    hasActionMore,
    normalizeActionPage,
    normalizeActionTabParam,
    type ActionTabKey,
    type ActionTabState
} from './action-list'

const activeActionTab = ref<ActionTabKey>('likes')
const actionTabs = reactive<Record<ActionTabKey, ActionTabState>>({
    likes: createActionTabState(),
    collections: createActionTabState()
})
const loginUser = ref<UserInfo | null>(null)
const userLoading = ref(false)
const removingActionIds = ref<Record<string, boolean>>({})

const currentActionState = computed(() => actionTabs[activeActionTab.value])
const currentActionCopy = computed(() => getActionCopy(activeActionTab.value))
const currentActionFooterText = computed(() => getActionFooterText(currentActionState.value))

function updateNavigationTitle() {
    uni.setNavigationBarTitle({
        title: currentActionCopy.value.title
    })
}

async function refreshLoginUser() {
    if (userLoading.value) return Boolean(loginUser.value?.id)

    userLoading.value = true
    try {
        loginUser.value = await getLoginUser()
        return true
    } catch (error) {
        loginUser.value = null
        showActionError(error, '请先登录')
        return false
    } finally {
        userLoading.value = false
    }
}

async function fetchActionList(tab: ActionTabKey = activeActionTab.value, reset = false) {
    const isReady = loginUser.value?.id || (await refreshLoginUser())
    const state = actionTabs[tab]
    if (!isReady) {
        state.error = '请先登录'
        state.initialized = false
        return
    }

    if (state.loading) return
    if (!reset && state.initialized && !hasActionMore(state)) return

    if (reset) {
        state.current = 1
    }

    state.loading = true
    state.error = ''
    try {
        const page = normalizeActionPage(await listPictures(createActionQuery(tab, state)))
        state.list = reset ? page.list : state.list.concat(page.list)
        state.total = page.total
        state.current += 1
        state.initialized = true
    } catch (error) {
        state.error = getErrorMessage(error, getActionCopy(tab).loadErrorText)
        if (state.initialized) {
            showActionError(error, state.error)
        }
    } finally {
        state.loading = false
    }
}

async function handleActionTabChange(tab: ActionTabKey) {
    if (activeActionTab.value === tab) return

    activeActionTab.value = tab
    updateNavigationTitle()

    if (!actionTabs[tab].initialized) {
        await fetchActionList(tab, true)
    }
}

async function handleRefreshActionList() {
    await fetchActionList(activeActionTab.value, true)
}

async function handleActionFooterTap() {
    const state = currentActionState.value
    if (state.loading) return

    if (state.error && state.initialized) {
        await fetchActionList(activeActionTab.value)
        return
    }

    if (hasActionMore(state)) {
        await fetchActionList(activeActionTab.value)
    }
}

async function handleRemoveAction(pictureId: string) {
    if (isRemovingAction(pictureId)) return

    const isReady = loginUser.value?.id || (await refreshLoginUser())
    const user = loginUser.value
    if (!isReady || !user?.id) return

    const tab = activeActionTab.value
    const copy = getActionCopy(tab)
    removingActionIds.value = {
        ...removingActionIds.value,
        [pictureId]: true
    }

    try {
        if (tab === 'likes') {
            await likePicture({
                pictureId,
                userId: user.id,
                status: 'CANCELLED'
            })
        } else {
            await favoritePicture({
                pictureId,
                userId: user.id,
                status: 'CANCELLED'
            })
        }

        uni.showToast({
            title: copy.removeSuccessText,
            icon: 'success'
        })
        await fetchActionList(tab, true)
    } catch (error) {
        showActionError(error, copy.removeErrorText)
    } finally {
        const nextRemovingIds = { ...removingActionIds.value }
        delete nextRemovingIds[pictureId]
        removingActionIds.value = nextRemovingIds
    }
}

function isRemovingAction(pictureId: string) {
    return Boolean(removingActionIds.value[pictureId])
}

function getImageUrl(picture: PictureItem) {
    return picture.thumbnailUrl || picture.url
}

function getPictureTitle(picture: PictureItem) {
    const filename = picture.filename?.replace(/\.[^/.]+$/, '')
    return filename || picture.introduction || '未命名图片'
}

function formatCount(value?: number) {
    return Number(value || 0)
}

function previewActionPicture(picture: PictureItem) {
    const current = picture.url || picture.thumbnailUrl
    const urls = currentActionState.value.list
        .map(item => item.url || item.thumbnailUrl)
        .filter((url): url is string => Boolean(url))

    if (!current || !urls.length) return

    uni.previewImage({
        current,
        urls
    })
}

function showActionError(error: unknown, fallbackMessage: string) {
    if (error instanceof RequestError) return

    uni.showToast({
        title: getErrorMessage(error, fallbackMessage),
        icon: 'none'
    })
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
    if (error instanceof Error && error.message) return error.message
    return fallbackMessage
}

onLoad(options => {
    activeActionTab.value = normalizeActionTabParam(options?.type)
    updateNavigationTitle()
    void fetchActionList(activeActionTab.value, true)
})

onReachBottom(() => {
    void handleActionFooterTap()
})
</script>

<style>
page {
    min-height: 100%;
    background: #f7f9fa;
}

.page {
    min-height: 100vh;
    box-sizing: border-box;
    padding: 24rpx;
}

.panel {
    background: #fff;
    border-radius: 32rpx;
    padding: 28rpx;
    margin-bottom: 24rpx;
    box-shadow: 0 4rpx 16rpx rgb(0 0 0 / 2%);
    border: 1rpx solid rgb(0 0 0 / 2%);
}

.panel__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20rpx;
    margin-bottom: 24rpx;
}

.panel__title-block {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
}

.panel__title {
    color: #111827;
    font-size: 34rpx;
    font-weight: 700;
    line-height: 46rpx;
}

.panel__desc {
    margin-top: 6rpx;
    color: #6b7280;
    font-size: 24rpx;
    line-height: 34rpx;
}

.panel__refresh {
    flex: 0 0 auto;
    padding: 10rpx 22rpx;
    border-radius: 999rpx;
    background: #ecfdf5;
    color: #059669;
    font-size: 24rpx;
    font-weight: 600;
    line-height: 34rpx;
}

.panel__refresh--hover {
    opacity: 0.72;
}

.tabs {
    display: flex;
    padding: 6rpx;
    border-radius: 22rpx;
    background: #f3f4f6;
}

.tab {
    flex: 1;
    height: 64rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 18rpx;
    color: #6b7280;
    font-size: 26rpx;
    font-weight: 600;
}

.tab--active {
    background: #10b981;
    color: #fff;
    box-shadow: 0 6rpx 14rpx rgb(16 185 129 / 18%);
}

.state {
    min-height: 60vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 48rpx;
    text-align: center;
}

.state__title {
    color: #111827;
    font-size: 32rpx;
    font-weight: 700;
    line-height: 44rpx;
}

.state__desc {
    margin-top: 12rpx;
    color: #6b7280;
    font-size: 26rpx;
    line-height: 38rpx;
}

.state__button {
    margin-top: 28rpx;
    padding: 14rpx 34rpx;
    border-radius: 999rpx;
    background: #10b981;
    color: #fff;
    font-size: 28rpx;
    font-weight: 600;
    line-height: 40rpx;
}

.list {
    display: flex;
    flex-direction: column;
    gap: 20rpx;
}

.card {
    position: relative;
    display: flex;
    min-height: 176rpx;
    padding: 18rpx;
    border-radius: 24rpx;
    background: #fff;
    border: 1rpx solid #edf1f5;
    box-shadow: 0 4rpx 16rpx rgb(0 0 0 / 2%);
    transition: opacity 0.2s;
}

.card--hover {
    opacity: 0.72;
}

.card__image {
    width: 140rpx;
    height: 140rpx;
    flex: 0 0 140rpx;
    border-radius: 20rpx;
    background: #eef2f7;
}

.card__content {
    flex: 1;
    min-width: 0;
    padding: 0 18rpx;
    display: flex;
    flex-direction: column;
}

.card__title {
    display: -webkit-box;
    overflow: hidden;
    color: #111827;
    font-size: 28rpx;
    font-weight: 700;
    line-height: 38rpx;
    word-break: break-all;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
}

.card__desc {
    display: -webkit-box;
    margin-top: 8rpx;
    overflow: hidden;
    color: #6b7280;
    font-size: 24rpx;
    line-height: 34rpx;
    word-break: break-all;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
}

.card__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10rpx;
    margin-top: auto;
    padding-top: 14rpx;
}

.card__pill,
.card__count {
    max-width: 100%;
    padding: 4rpx 12rpx;
    border-radius: 999rpx;
    font-size: 22rpx;
    line-height: 30rpx;
}

.card__pill {
    background: rgb(16 185 129 / 10%);
    color: #059669;
}

.card__count {
    background: #f9fafb;
    color: #6b7280;
}

.card__remove {
    align-self: flex-start;
    flex: 0 0 auto;
    padding: 8rpx 16rpx;
    border-radius: 999rpx;
    background: rgb(244 63 94 / 10%);
    color: #e11d48;
    font-size: 22rpx;
    font-weight: 600;
    line-height: 32rpx;
}

.card__remove--loading {
    background: #eef2f7;
    color: #9ca3af;
}

.footer {
    padding: 24rpx 0 12rpx;
    color: #9ca3af;
    font-size: 24rpx;
    line-height: 34rpx;
    text-align: center;
}

.footer--hover {
    color: #059669;
}
</style>
