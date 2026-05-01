<template>
    <view class="page">
        <view v-if="isInitialLoading" class="state">
            <view class="loading-grid">
                <view class="loading-column">
                    <view class="skeleton-card skeleton-card--large" />
                    <view class="skeleton-card" />
                </view>
                <view class="loading-column">
                    <view class="skeleton-card" />
                    <view class="skeleton-card skeleton-card--large" />
                </view>
            </view>
            <text class="state__text">正在加载图片...</text>
        </view>

        <view v-else-if="!hasPictures" class="state empty-state">
            <text class="empty-state__title">{{ loadError ? '图片加载失败' : '暂无推荐图片' }}</text>
            <text class="empty-state__desc">{{ loadError || '稍后再来看看新的图片内容' }}</text>
            <view class="retry-button" @tap="reloadPictures">重新加载</view>
        </view>

        <view v-else class="waterfall">
            <view v-for="(column, columnIndex) in columns" :key="columnIndex" class="waterfall__column">
                <view
                    v-for="item in column"
                    :key="item.picture.id"
                    class="picture-card"
                    @tap="previewPicture(item.picture)"
                >
                    <view
                        class="picture-card__image-wrapper"
                        :style="{
                            paddingBottom:
                                item.picture.height && item.picture.width
                                    ? (item.picture.height / item.picture.width) * 100 + '%'
                                    : '100%'
                        }"
                    >
                        <view v-if="!isImageLoaded(item.picture.id)" class="picture-card__image-placeholder" />
                        <image
                            class="picture-card__image"
                            :src="getImageUrl(item.picture)"
                            lazy-load
                            @load="onImageLoad(item.picture.id)"
                        />
                    </view>
                    <view class="picture-card__body">
                        <text class="picture-card__title">{{ getPictureTitle(item.picture) }}</text>
                        <text v-if="item.picture.introduction" class="picture-card__desc">
                            {{ item.picture.introduction }}
                        </text>
                        <view class="picture-card__meta">
                            <text class="picture-card__meta-item">
                                {{ item.picture.width }} x {{ item.picture.height }}
                            </text>
                            <text v-if="item.picture.category" class="picture-card__meta-item">
                                {{ item.picture.category }}
                            </text>
                        </view>
                        <view v-if="getVisibleTags(item.picture).length" class="picture-card__tags">
                            <text v-for="tag in getVisibleTags(item.picture)" :key="tag" class="picture-card__tag">
                                #{{ tag }}
                            </text>
                        </view>
                    </view>
                </view>
            </view>
        </view>

        <view v-if="hasPictures" class="footer-state" @tap="handleFooterTap">
            <text>{{ footerText }}</text>
        </view>
    </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import { recommendPictures } from '@/api/picture'
import type { PictureItem } from '@/api/types'
import { appendWaterfallItems, type WaterfallColumns } from './waterfall'

const PAGE_SIZE = 12
const COLUMN_WIDTH_RPX = 342

const columns = ref<WaterfallColumns>(createEmptyColumns())
const currentPage = ref(1)
const total = ref<number | null>(null)
const loading = ref(false)
const loadError = ref('')
const loadedImages = ref<Record<string, boolean>>({})

function onImageLoad(id: string | number) {
    loadedImages.value[String(id)] = true
}

function isImageLoaded(id: string | number) {
    return Boolean(loadedImages.value[String(id)])
}

const loadedCount = computed(() => columns.value.reduce((count, column) => count + column.length, 0))
const hasPictures = computed(() => loadedCount.value > 0)
const hasMore = computed(() => total.value === null || loadedCount.value < total.value)
const isInitialLoading = computed(() => loading.value && !hasPictures.value)
const footerText = computed(() => {
    if (loading.value) return '正在加载更多...'
    if (loadError.value) return '加载失败，点击重试'
    if (!hasMore.value) return '已经到底了'
    return '上拉加载更多'
})

function createEmptyColumns(): WaterfallColumns {
    return [[], []]
}

async function loadPictures(reset = false) {
    if (loading.value) return
    if (!reset && !hasMore.value) return

    loading.value = true
    loadError.value = ''
    const nextPage = reset ? 1 : currentPage.value

    try {
        const result = await recommendPictures({
            current: String(nextPage),
            pageSize: String(PAGE_SIZE)
        })
        const pictures = Array.isArray(result.list) ? result.list : []

        total.value = Number(result.total || 0)
        columns.value = appendWaterfallItems(pictures, reset ? createEmptyColumns() : columns.value, COLUMN_WIDTH_RPX)
        currentPage.value = nextPage + 1
    } catch (error) {
        loadError.value = getErrorMessage(error)
        if (hasPictures.value) {
            uni.showToast({
                title: loadError.value,
                icon: 'none'
            })
        }
    } finally {
        loading.value = false
    }
}

function reloadPictures() {
    total.value = null
    currentPage.value = 1
    columns.value = createEmptyColumns()
    loadedImages.value = {}
    void loadPictures(true)
}

function handleFooterTap() {
    if (!loadError.value || loading.value) return
    void loadPictures()
}

function getImageUrl(picture: PictureItem) {
    return picture.thumbnailUrl || picture.url
}

function getPictureTitle(picture: PictureItem) {
    const filename = picture.filename?.replace(/\.[^/.]+$/, '')
    return filename || picture.introduction || '未命名图片'
}

function getVisibleTags(picture: PictureItem) {
    return (picture.tags || []).slice(0, 2)
}

function previewPicture(picture: PictureItem) {
    const current = picture.url || picture.thumbnailUrl
    const urls = columns.value
        .flatMap(column => column.map(item => item.picture.url || item.picture.thumbnailUrl))
        .filter((url): url is string => Boolean(url))

    if (!current || !urls.length) return

    uni.previewImage({
        current,
        urls
    })
}

function getErrorMessage(error: unknown) {
    if (error instanceof Error && error.message) return error.message
    return '图片加载失败，请稍后重试'
}

onLoad(() => {
    void loadPictures(true)
})

onReachBottom(() => {
    void loadPictures()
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
    padding: 24rpx 20rpx 36rpx;
}

.waterfall {
    display: flex;
    align-items: flex-start;
}

.waterfall__column {
    flex: 1;
    min-width: 0;
}

.waterfall__column + .waterfall__column {
    margin-left: 20rpx;
}

.picture-card {
    position: relative;
    margin-bottom: 20rpx;
    overflow: hidden;
    border-radius: 24rpx;
    background: #fff;
    box-shadow:
        0 4rpx 16rpx rgb(0 0 0 / 4%),
        0 8rpx 32rpx rgb(0 0 0 / 4%);
    transition:
        transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
        box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    border: 1rpx solid rgb(0 0 0 / 2%);
}

.picture-card:active {
    transform: scale(0.98);
    box-shadow: 0 2rpx 8rpx rgb(0 0 0 / 4%);
}

.picture-card__image-wrapper {
    position: relative;
    width: 100%;
    background: #f0f2f5;
    overflow: hidden;
}

.picture-card__image {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    display: block;
    z-index: 0;
}

.picture-card__image-placeholder {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
    background: linear-gradient(135deg, #f1f5f9 0%, #e5e7eb 100%);
    pointer-events: none;
}

.picture-card__body {
    padding: 20rpx 20rpx 24rpx;
    background: linear-gradient(to bottom, #fff, #fafafa);
}

.picture-card__title {
    display: -webkit-box;
    overflow: hidden;
    color: #111827;
    font-size: 28rpx;
    font-weight: 600;
    line-height: 40rpx;
    word-break: break-all;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
}

.picture-card__desc {
    display: -webkit-box;
    margin-top: 10rpx;
    overflow: hidden;
    color: #4b5563;
    font-size: 24rpx;
    line-height: 36rpx;
    word-break: break-all;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
}

.picture-card__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin-top: 16rpx;
    gap: 16rpx;
}

.picture-card__meta-item {
    color: #9ca3af;
    font-size: 22rpx;
    line-height: 30rpx;
    font-weight: 500;
}

.picture-card__tags {
    display: flex;
    flex-wrap: wrap;
    margin-top: 12rpx;
    gap: 12rpx;
}

.picture-card__tag {
    max-width: 100%;
    padding: 6rpx 14rpx;
    overflow: hidden;
    border-radius: 12rpx;
    background: rgb(16 185 129 / 8%);
    color: #059669;
    font-size: 22rpx;
    font-weight: 500;
    line-height: 28rpx;
    text-overflow: ellipsis;
    white-space: nowrap;
    border: 1rpx solid rgb(16 185 129 / 10%);
}

.state {
    min-height: 70vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

.state__text {
    margin-top: 24rpx;
    color: #687386;
    font-size: 26rpx;
}

.loading-grid {
    width: 100%;
    display: flex;
    align-items: flex-start;
}

.loading-column {
    flex: 1;
}

.loading-column + .loading-column {
    margin-left: 20rpx;
}

.skeleton-card {
    height: 360rpx;
    margin-bottom: 20rpx;
    border-radius: 24rpx;
    background: #f0f2f5;
    animation: pulse 1.5s infinite ease-in-out;
}

.skeleton-card--large {
    height: 480rpx;
}

@keyframes pulse {
    0% {
        opacity: 1;
    }

    50% {
        opacity: 0.5;
    }

    100% {
        opacity: 1;
    }
}

.empty-state {
    padding: 0 48rpx;
    text-align: center;
}

.empty-state__title {
    color: #111827;
    font-size: 32rpx;
    font-weight: 600;
    line-height: 44rpx;
}

.empty-state__desc {
    margin-top: 12rpx;
    color: #6b7280;
    font-size: 26rpx;
    line-height: 38rpx;
}

.retry-button {
    margin-top: 32rpx;
    padding: 16rpx 40rpx;
    border-radius: 40rpx;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #fff;
    font-size: 28rpx;
    font-weight: 600;
    line-height: 40rpx;
    box-shadow: 0 8rpx 16rpx rgb(16 185 129 / 20%);
    transition:
        transform 0.2s,
        box-shadow 0.2s;
}

.retry-button:active {
    transform: scale(0.96);
    box-shadow: 0 4rpx 8rpx rgb(16 185 129 / 15%);
}

.footer-state {
    padding: 32rpx 0 16rpx;
    color: #9ca3af;
    font-size: 24rpx;
    line-height: 34rpx;
    text-align: center;
}
</style>
