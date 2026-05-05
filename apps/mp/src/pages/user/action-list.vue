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
                    v-for="tabKey in tabKeys"
                    :key="tabKey"
                    class="tab"
                    :class="{ 'tab--active': activeActionTab === tabKey }"
                    @tap="handleActionTabChange(tabKey)"
                >
                    {{ getActionCopy(tabKey).title }}
                </view>
                <view class="tab-indicator" :style="{ transform: `translateX(${activeTabIndex * 100}%)` }"></view>
            </view>
        </view>

        <swiper class="action-swiper" :current="activeTabIndex" @change="handleSwiperChange">
            <swiper-item v-for="tabKey in tabKeys" :key="tabKey">
                <scroll-view class="action-scroll" scroll-y @scrolltolower="handleReachBottom(tabKey)">
                    <view v-if="actionTabs[tabKey].loading && !actionTabs[tabKey].initialized" class="state">
                        <text class="state__title">正在加载...</text>
                    </view>
                    <view v-else-if="actionTabs[tabKey].error && !actionTabs[tabKey].initialized" class="state">
                        <text class="state__title">加载失败</text>
                        <text class="state__desc">{{ actionTabs[tabKey].error }}</text>
                        <view class="state__button" @tap="fetchActionList(tabKey, true)">重新加载</view>
                    </view>
                    <view v-else-if="!actionTabs[tabKey].list.length" class="state">
                        <text class="state__title">{{ getActionCopy(tabKey).emptyTitle }}</text>
                        <text class="state__desc">{{ getActionCopy(tabKey).emptyDescription }}</text>
                    </view>
                    <view v-else class="list">
                        <view
                            v-for="picture in actionTabs[tabKey].list"
                            :key="picture.id"
                            class="card"
                            hover-class="card--hover"
                            @tap="handlePictureCardTap(picture, tabKey)"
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
                                    <text class="card__count">{{ formatCount(picture.viewNumber) }} 浏览</text>
                                    <text v-if="getViewedAtText(picture, tabKey)" class="card__count">
                                        {{ getViewedAtText(picture, tabKey) }}
                                    </text>
                                </view>
                            </view>
                            <view
                                class="card__remove"
                                :class="{ 'card__remove--loading': isRemovingAction(picture.id) }"
                                @tap.stop="handleRemoveAction(picture.id, tabKey)"
                            >
                                {{ isRemovingAction(picture.id) ? '处理中' : getActionCopy(tabKey).removeText }}
                            </view>
                        </view>

                        <view class="footer" hover-class="footer--hover" @tap="handleReachBottom(tabKey)">
                            {{ getActionFooterText(actionTabs[tabKey]) }}
                        </view>
                    </view>
                </scroll-view>
            </swiper-item>
        </swiper>
    </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { favoritePicture, likePicture } from '@/api/interaction'
import { listPictures } from '@/api/picture'
import { getLoginUser } from '@/api/user'
import type { PictureItem, UserInfo } from '@/api/types'
import { readBrowseHistory, removeBrowseHistoryItem, type BrowseHistoryItem } from '@/services/browse-history'
import { RequestError } from '@/services/request'
import {
    createActionQuery,
    createActionTabState,
    getActionCopy,
    getActionFooterText,
    hasActionMore,
    isRemoteActionTabKey,
    normalizeActionPage,
    normalizeActionTabParam,
    type ActionTabKey,
    type ActionTabState
} from './action-list'

const tabKeys: ActionTabKey[] = ['likes', 'collections', 'views']
const activeActionTab = ref<ActionTabKey>('likes')
const activeTabIndex = computed(() => Math.max(0, tabKeys.indexOf(activeActionTab.value)))

const actionTabs = reactive<Record<ActionTabKey, ActionTabState>>({
    likes: createActionTabState(),
    collections: createActionTabState(),
    views: createActionTabState()
})
const loginUser = ref<UserInfo | null>(null)
const userLoading = ref(false)
const removingActionIds = ref<Record<string, boolean>>({})

const currentActionCopy = computed(() => getActionCopy(activeActionTab.value))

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
        if (tab === 'views') {
            const history = readBrowseHistory()
            const skip = (state.current - 1) * state.pageSize
            const pageList = history.slice(skip, skip + state.pageSize)
            state.list = reset ? pageList : state.list.concat(pageList)
            state.total = history.length
        } else if (isRemoteActionTabKey(tab)) {
            const page = normalizeActionPage(await listPictures(createActionQuery(tab, state)))
            state.list = reset ? page.list : state.list.concat(page.list)
            state.total = page.total
        }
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

function handleSwiperChange(e: any) {
    const current = e.detail.current
    const tab = tabKeys[current]
    if (tab) {
        void handleActionTabChange(tab)
    }
}

async function handleRefreshActionList() {
    await fetchActionList(activeActionTab.value, true)
}

async function handleReachBottom(tabKey: ActionTabKey) {
    const state = actionTabs[tabKey]
    if (state.loading) return

    if (state.error && state.initialized) {
        await fetchActionList(tabKey)
        return
    }

    if (hasActionMore(state)) {
        await fetchActionList(tabKey)
    }
}

async function handleRemoveAction(pictureId: string, tabKey: ActionTabKey) {
    if (isRemovingAction(pictureId)) return

    const isReady = loginUser.value?.id || (await refreshLoginUser())
    const user = loginUser.value
    if (!isReady || !user?.id) return

    const copy = getActionCopy(tabKey)
    removingActionIds.value = {
        ...removingActionIds.value,
        [pictureId]: true
    }

    try {
        if (tabKey === 'likes') {
            await likePicture({
                pictureId,
                userId: user.id,
                status: 'CANCELLED'
            })
        } else if (tabKey === 'collections') {
            await favoritePicture({
                pictureId,
                userId: user.id,
                status: 'CANCELLED'
            })
        } else {
            removeBrowseHistoryItem(pictureId)
        }

        uni.showToast({
            title: copy.removeSuccessText,
            icon: 'success'
        })
        await fetchActionList(tabKey, true)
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

function getPictureTitle(picture: PictureItem & { name?: string }) {
    if (picture.name) return picture.name
    const filename = picture.filename?.replace(/\.[^/.]+$/, '')
    return filename || picture.introduction || '未命名图片'
}

function formatCount(value?: number) {
    return Number(value || 0)
}

function handlePictureCardTap(picture: PictureItem, tabKey: ActionTabKey) {
    if (tabKey === 'views') {
        uni.navigateTo({
            url: `/pages/picture/detail?id=${picture.id}`
        })
        return
    }

    previewActionPicture(picture, tabKey)
}

function previewActionPicture(picture: PictureItem, tabKey: ActionTabKey) {
    const current = picture.url || picture.thumbnailUrl
    const urls = actionTabs[tabKey].list
        .map(item => item.url || item.thumbnailUrl)
        .filter((url): url is string => Boolean(url))

    if (!current || !urls.length) return

    uni.previewImage({
        current,
        urls
    })
}

function getViewedAtText(picture: PictureItem, tabKey: ActionTabKey) {
    if (tabKey !== 'views') return ''

    const viewedAt = (picture as Partial<BrowseHistoryItem>).viewedAt
    if (!viewedAt) return ''

    const date = new Date(viewedAt)
    if (Number.isNaN(date.getTime())) return ''

    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minute = 60 * 1000
    const hour = 60 * minute
    const day = 24 * hour

    if (diff < minute) return '刚刚浏览'
    if (diff < hour) return `${Math.max(1, Math.floor(diff / minute))} 分钟前`
    if (diff < day) return `${Math.floor(diff / hour)} 小时前`
    if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`

    const month = `${date.getMonth() + 1}`.padStart(2, '0')
    const dayOfMonth = `${date.getDate()}`.padStart(2, '0')
    return `${month}/${dayOfMonth} 浏览`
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
</script>

<style>
page {
    height: 100%;
    background: var(--page-bg);
}

.page {
    height: 100vh;
    box-sizing: border-box;
    padding: 24rpx;
    display: flex;
    flex-direction: column;
}

.panel {
    flex: 0 0 auto;
    background: var(--card-bg);
    border-radius: 32rpx;
    padding: 28rpx;
    margin-bottom: 24rpx;
    box-shadow: var(--shadow-sm);
    border: 1rpx solid var(--border-light);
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
    color: var(--text-primary);
    font-size: 34rpx;
    font-weight: 700;
    line-height: 46rpx;
}

.panel__desc {
    margin-top: 6rpx;
    color: var(--text-secondary);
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
    position: relative;
    display: flex;
    padding: 6rpx;
    border-radius: 22rpx;
    background: var(--input-bg);
    z-index: 1;
}

.tab {
    position: relative;
    z-index: 2;
    flex: 1;
    height: 64rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 18rpx;
    color: var(--text-secondary);
    font-size: 26rpx;
    font-weight: 600;
    transition: color 0.3s;
}

.tab--active {
    color: #fff;
}

.tab-indicator {
    position: absolute;
    top: 6rpx;
    left: 6rpx;
    width: calc((100% - 12rpx) / 3);
    height: 64rpx;
    background: #10b981;
    border-radius: 18rpx;
    box-shadow: 0 6rpx 14rpx rgb(16 185 129 / 18%);
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 1;
}

.action-swiper {
    flex: 1;
    min-height: 0;
}

.action-scroll {
    height: 100%;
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
    color: var(--text-primary);
    font-size: 32rpx;
    font-weight: 700;
    line-height: 44rpx;
}

.state__desc {
    margin-top: 12rpx;
    color: var(--text-secondary);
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
    padding-bottom: 24rpx;
}

.card {
    position: relative;
    display: flex;
    min-height: 176rpx;
    padding: 18rpx;
    border-radius: 24rpx;
    background: var(--card-bg);
    border: 1rpx solid var(--border-color);
    box-shadow: var(--shadow-sm);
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
    background: var(--input-bg);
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
    color: var(--text-primary);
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
    color: var(--text-secondary);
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
    background: var(--card-bg-secondary);
    color: var(--text-secondary);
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
    background: var(--input-bg);
    color: var(--text-muted);
}

.footer {
    padding: 24rpx 0 12rpx;
    color: var(--text-muted);
    font-size: 24rpx;
    line-height: 34rpx;
    text-align: center;
}

.footer--hover {
    color: #059669;
}
</style>
