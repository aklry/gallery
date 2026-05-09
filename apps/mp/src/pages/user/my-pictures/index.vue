<template>
    <view class="page">
        <view class="panel">
            <view class="panel__title-block">
                <text class="panel__title">我的发布</text>
                <text class="panel__desc">查看你发布的图片及审核进度，未通过的图片会显示审核原因。</text>
            </view>
            <view class="panel__actions">
                <view
                    class="panel__button panel__button--secondary"
                    hover-class="panel__button--hover"
                    @tap="handleRefresh"
                >
                    刷新
                </view>
                <view class="panel__button" hover-class="panel__button--hover" @tap="handleUploadTap">发布图片</view>
            </view>
        </view>

        <scroll-view class="content-scroll" scroll-y @scrolltolower="handleReachBottom">
            <view v-if="state.loading && !state.initialized" class="state">
                <text class="state__title">正在加载...</text>
            </view>

            <view v-else-if="state.error && !state.initialized" class="state">
                <text class="state__title">加载失败</text>
                <text class="state__desc">{{ state.error }}</text>
                <view class="state__button" hover-class="state__button--hover" @tap="fetchMyPictures(true)">
                    重新加载
                </view>
            </view>

            <view v-else-if="!state.list.length" class="state">
                <text class="state__title">还没有发布图片</text>
                <text class="state__desc">发布后的图片会先进入审核流程，审核结果会在这里展示。</text>
                <view class="state__button" hover-class="state__button--hover" @tap="handleUploadTap">去发布</view>
            </view>

            <view v-else class="list">
                <view
                    v-for="picture in state.list"
                    :key="picture.id"
                    class="card"
                    hover-class="card--hover"
                    @tap="handlePictureTap(picture.id)"
                >
                    <image class="card__image" :src="getImageUrl(picture)" mode="aspectFill" lazy-load />

                    <view class="card__content">
                        <view class="card__header">
                            <text class="card__title">{{ getPictureTitle(picture) }}</text>
                            <text class="status" :class="getReviewStatusCopy(picture.reviewStatus).className">
                                {{ getReviewStatusCopy(picture.reviewStatus).text }}
                            </text>
                        </view>

                        <text v-if="picture.introduction" class="card__desc">{{ picture.introduction }}</text>

                        <view class="card__meta">
                            <text v-if="picture.category" class="card__pill">{{ picture.category }}</text>
                            <text class="card__count">{{ formatCount(picture.viewNumber) }} 浏览</text>
                            <text class="card__count">{{ formatCount(picture.likeNumber) }} 点赞</text>
                            <text class="card__count">{{ formatCount(picture.collectionNumber) }} 收藏</text>
                        </view>

                        <view v-if="picture.reviewStatus === 2 && picture.reviewMessage" class="reject-reason">
                            <text class="reject-reason__label">原因</text>
                            <text class="reject-reason__text">{{ picture.reviewMessage }}</text>
                        </view>

                        <text v-if="picture.createTime" class="card__time">
                            发布于 {{ formatTime(picture.createTime) }}
                        </text>
                    </view>
                </view>

                <view class="footer" hover-class="footer--hover" @tap="handleReachBottom">
                    {{ getMyPictureFooterText(state) }}
                </view>
            </view>
        </scroll-view>
    </view>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { listMyPictures } from '@/api/picture'
import { getLoginUser } from '@/api/user'
import type { PictureItem } from '@/api/types'
import { RequestError } from '@/services/request'
import {
    createMyPictureQuery,
    createMyPicturesState,
    getMyPictureFooterText,
    getReviewStatusCopy,
    hasMyPictureMore,
    normalizeMyPicturePage
} from './index'

const state = reactive(createMyPicturesState())

async function ensureLoggedIn() {
    try {
        await getLoginUser()
        return true
    } catch (error) {
        state.error = getErrorMessage(error, '请先登录后查看发布记录')
        state.initialized = false
        return false
    }
}

async function fetchMyPictures(reset = false) {
    if (state.loading) return
    if (!reset && state.initialized && !hasMyPictureMore(state)) return

    const isReady = await ensureLoggedIn()
    if (!isReady) return

    if (reset) {
        state.current = 1
    }

    state.loading = true
    state.error = ''
    try {
        const page = normalizeMyPicturePage(await listMyPictures(createMyPictureQuery(state)))
        state.list = reset ? page.list : state.list.concat(page.list)
        state.total = page.total
        state.current += 1
        state.initialized = true
    } catch (error) {
        state.error = getErrorMessage(error, '获取发布记录失败')
        if (state.initialized) {
            showErrorToast(state.error)
        }
    } finally {
        state.loading = false
    }
}

async function handleRefresh() {
    await fetchMyPictures(true)
}

async function handleReachBottom() {
    if (state.loading) return

    if (state.error && state.initialized) {
        await fetchMyPictures()
        return
    }

    if (hasMyPictureMore(state)) {
        await fetchMyPictures()
    }
}

function handleUploadTap() {
    uni.navigateTo({
        url: '/pages/picture/create/index'
    })
}

function handlePictureTap(pictureId: string) {
    uni.navigateTo({
        url: `/pages/picture/detail/index?id=${pictureId}`
    })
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

function formatTime(value: string) {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '未知时间'

    const month = `${date.getMonth() + 1}`.padStart(2, '0')
    const day = `${date.getDate()}`.padStart(2, '0')
    const hour = `${date.getHours()}`.padStart(2, '0')
    const minute = `${date.getMinutes()}`.padStart(2, '0')
    return `${month}/${day} ${hour}:${minute}`
}

function showErrorToast(message: string) {
    uni.showToast({
        title: message,
        icon: 'none'
    })
}

function getErrorMessage(error: unknown, fallback: string) {
    if (error instanceof RequestError) return error.message || fallback
    if (error instanceof Error && error.message) return error.message
    return fallback
}

onLoad(() => {
    void fetchMyPictures(true)
})

onPullDownRefresh(async () => {
    try {
        await fetchMyPictures(true)
    } finally {
        uni.stopPullDownRefresh()
    }
})
</script>

<style lang="scss" scoped>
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
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20rpx;
    padding: 28rpx;
    margin-bottom: 24rpx;
    border-radius: 32rpx;
    background: var(--card-bg);
    border: 1rpx solid var(--border-light);
    box-shadow: var(--shadow-sm);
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

.panel__actions {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    gap: 12rpx;
}

.panel__button {
    min-width: 128rpx;
    padding: 10rpx 20rpx;
    border-radius: 999rpx;
    background: #10b981;
    color: #fff;
    font-size: 24rpx;
    font-weight: 600;
    line-height: 34rpx;
    text-align: center;
}

.panel__button--secondary {
    background: #ecfdf5;
    color: #059669;
}

.panel__button--hover {
    opacity: 0.72;
}

.content-scroll {
    flex: 1;
    min-height: 0;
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

.state__button--hover {
    opacity: 0.72;
}

.list {
    display: flex;
    flex-direction: column;
    gap: 20rpx;
    padding-bottom: 24rpx;
}

.card {
    display: flex;
    min-height: 188rpx;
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
    width: 156rpx;
    height: 156rpx;
    flex: 0 0 156rpx;
    border-radius: 20rpx;
    background: var(--input-bg);
}

.card__content {
    flex: 1;
    min-width: 0;
    padding-left: 18rpx;
    display: flex;
    flex-direction: column;
}

.card__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12rpx;
}

.card__title {
    flex: 1;
    min-width: 0;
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

.status {
    flex: 0 0 auto;
    padding: 6rpx 14rpx;
    border-radius: 999rpx;
    font-size: 22rpx;
    font-weight: 700;
    line-height: 30rpx;
}

.status--reviewing {
    background: rgb(245 158 11 / 12%);
    color: #d97706;
}

.status--pass {
    background: rgb(16 185 129 / 12%);
    color: #059669;
}

.status--reject {
    background: rgb(244 63 94 / 12%);
    color: #e11d48;
}

.status--unknown {
    background: var(--card-bg-secondary);
    color: var(--text-secondary);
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
    margin-top: 14rpx;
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

.reject-reason {
    display: flex;
    align-items: flex-start;
    gap: 10rpx;
    margin-top: 14rpx;
    padding: 12rpx;
    border-radius: 18rpx;
    background: rgb(244 63 94 / 8%);
}

.reject-reason__label {
    flex: 0 0 auto;
    color: #e11d48;
    font-size: 22rpx;
    font-weight: 700;
    line-height: 32rpx;
}

.reject-reason__text {
    flex: 1;
    min-width: 0;
    color: #be123c;
    font-size: 22rpx;
    line-height: 32rpx;
    word-break: break-all;
}

.card__time {
    margin-top: 12rpx;
    color: var(--text-muted);
    font-size: 22rpx;
    line-height: 30rpx;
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
