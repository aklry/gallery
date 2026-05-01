<template>
    <view class="page">
        <view v-if="isInitialLoading" class="state loading-state">
            <view class="modern-loader">
                <view class="loader-circle loader-circle--1"></view>
                <view class="loader-circle loader-circle--2"></view>
                <view class="loader-circle loader-circle--3"></view>
            </view>
            <text class="state__text">正在发现美图...</text>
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
                        <view class="picture-card__actions">
                            <view class="action-btn" @tap.stop="handleLike(item.picture)">
                                <image
                                    class="action-icon"
                                    :src="isLiked(item.picture.id) ? heartFilledIcon : heartIcon"
                                />
                                <text class="action-count">{{ getLikeCount(item.picture) || '点赞' }}</text>
                            </view>
                            <view class="action-btn" @tap.stop="handleFavorite(item.picture)">
                                <image
                                    class="action-icon"
                                    :src="isCollected(item.picture.id) ? bookmarkFilledIcon : bookmarkIcon"
                                />
                                <text class="action-count">{{ getCollectionCount(item.picture) || '收藏' }}</text>
                            </view>
                            <view class="action-btn" @tap.stop="handleDownload(item.picture)">
                                <image class="action-icon" :src="downloadIcon" />
                            </view>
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
import { likePicture, favoritePicture, recordPictureDownload } from '@/api/interaction'
import type { PictureItem } from '@/api/types'
import { appendWaterfallItems, type WaterfallColumns } from './waterfall'

const PAGE_SIZE = 12
const COLUMN_WIDTH_RPX = 342

const columns = ref<WaterfallColumns>(createEmptyColumns())
const currentPage = ref(1)
const total = ref<number | null>(null)
const loading = ref(false)
const isFirstLoad = ref(true)
const loadError = ref('')
const loadedImages = ref<Record<string, boolean>>({})

const likedPictureIds = ref<Set<string>>(new Set())
const collectedPictureIds = ref<Set<string>>(new Set())
const localLikeCounts = ref<Record<string, number>>({})
const localCollectionCounts = ref<Record<string, number>>({})

const heartIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`
const heartFilledIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#F43F5E" stroke="#F43F5E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`
const bookmarkIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`
const bookmarkFilledIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#10B981" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`
const downloadIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`

function buildDataUri(svg: string) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const heartIcon = buildDataUri(heartIconSvg)
const heartFilledIcon = buildDataUri(heartFilledIconSvg)
const bookmarkIcon = buildDataUri(bookmarkIconSvg)
const bookmarkFilledIcon = buildDataUri(bookmarkFilledIconSvg)
const downloadIcon = buildDataUri(downloadIconSvg)

function onImageLoad(id: string | number) {
    loadedImages.value[String(id)] = true
}

function isImageLoaded(id: string | number) {
    return Boolean(loadedImages.value[String(id)])
}

const loadedCount = computed(() => columns.value.reduce((count, column) => count + column.length, 0))
const hasPictures = computed(() => loadedCount.value > 0)
const hasMore = computed(() => total.value === null || loadedCount.value < total.value)
const isInitialLoading = computed(() => isFirstLoad.value || (loading.value && !hasPictures.value))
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
        if (isFirstLoad.value) {
            isFirstLoad.value = false
        }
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

function getLikeCount(picture: PictureItem) {
    return localLikeCounts.value[picture.id] ?? picture.likeNumber ?? 0
}

function getCollectionCount(picture: PictureItem) {
    return localCollectionCounts.value[picture.id] ?? picture.collectionNumber ?? 0
}

function isLiked(pictureId: string) {
    return likedPictureIds.value.has(pictureId)
}

function isCollected(pictureId: string) {
    return collectedPictureIds.value.has(pictureId)
}

async function handleLike(picture: PictureItem) {
    const pictureId = picture.id
    const currentlyLiked = isLiked(pictureId)
    const newStatus = currentlyLiked ? 'CANCELLED' : 'ACTIVE'

    if (currentlyLiked) {
        likedPictureIds.value.delete(pictureId)
        localLikeCounts.value[pictureId] = Math.max(0, getLikeCount(picture) - 1)
    } else {
        likedPictureIds.value.add(pictureId)
        localLikeCounts.value[pictureId] = getLikeCount(picture) + 1
    }

    try {
        await likePicture({ pictureId, status: newStatus })
    } catch (error) {
        if (currentlyLiked) {
            likedPictureIds.value.add(pictureId)
            localLikeCounts.value[pictureId] = getLikeCount(picture) + 1
        } else {
            likedPictureIds.value.delete(pictureId)
            localLikeCounts.value[pictureId] = Math.max(0, getLikeCount(picture) - 1)
        }
        uni.showToast({ title: '操作失败', icon: 'none' })
    }
}

async function handleFavorite(picture: PictureItem) {
    const pictureId = picture.id
    const currentlyCollected = isCollected(pictureId)
    const newStatus = currentlyCollected ? 'CANCELLED' : 'ACTIVE'

    if (currentlyCollected) {
        collectedPictureIds.value.delete(pictureId)
        localCollectionCounts.value[pictureId] = Math.max(0, getCollectionCount(picture) - 1)
    } else {
        collectedPictureIds.value.add(pictureId)
        localCollectionCounts.value[pictureId] = getCollectionCount(picture) + 1
    }

    try {
        await favoritePicture({ pictureId, status: newStatus })
    } catch (error) {
        if (currentlyCollected) {
            collectedPictureIds.value.add(pictureId)
            localCollectionCounts.value[pictureId] = getCollectionCount(picture) + 1
        } else {
            collectedPictureIds.value.delete(pictureId)
            localCollectionCounts.value[pictureId] = Math.max(0, getCollectionCount(picture) - 1)
        }
        uni.showToast({ title: '操作失败', icon: 'none' })
    }
}

async function handleDownload(picture: PictureItem) {
    const url = picture.url || picture.thumbnailUrl
    if (!url) {
        uni.showToast({ title: '图片地址不存在', icon: 'none' })
        return
    }

    uni.showLoading({ title: '下载中...' })
    uni.downloadFile({
        url,
        success: res => {
            if (res.statusCode === 200) {
                uni.saveImageToPhotosAlbum({
                    filePath: res.tempFilePath,
                    success: () => {
                        uni.showToast({ title: '已保存到相册', icon: 'success' })
                        recordPictureDownload(picture.id).catch(() => {})
                    },
                    fail: () => {
                        uni.showToast({ title: '保存失败，请检查权限', icon: 'none' })
                    }
                })
            } else {
                uni.showToast({ title: '下载失败', icon: 'none' })
            }
        },
        fail: () => {
            uni.showToast({ title: '下载失败', icon: 'none' })
        },
        complete: () => {
            uni.hideLoading()
        }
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

<style lang="scss" scoped>
@import './index';
</style>
