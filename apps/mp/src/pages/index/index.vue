<template>
    <view class="page">
        <view class="search-entry" hover-class="search-entry--hover" @tap="navigateToSearch">
            <view class="search-entry__icon"></view>
            <text class="search-entry__placeholder">搜索图片</text>
        </view>
        <wd-tabs
            v-model="activeTab"
            slidable="always"
            auto-line-width
            custom-class="category-tabs"
            @change="handleTabChange"
        >
            <wd-tab title="推荐" name="recommend" />
            <wd-tab v-for="category in categories" :key="category" :title="category" :name="category" />
        </wd-tabs>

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
                    @tap="navigateToDetail(item.picture.id)"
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

        <app-tabbar :current="0" />
    </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { getPictureTagCategory, recommendPictures, queryPictures } from '@/api/picture'
import type { PictureItem } from '@/api/types'
import { appendWaterfallItems, type WaterfallColumns } from './waterfall'

const PAGE_SIZE = 12
const COLUMN_WIDTH_RPX = 342

const categories = ref<string[]>([])
const selectedCategory = ref('')
const activeTab = ref<string>('')

const columns = ref<WaterfallColumns>(createEmptyColumns())
const currentPage = ref(1)
const total = ref<number | null>(null)
const loading = ref(false)
const isFirstLoad = ref(true)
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

function resetPictureState() {
    total.value = null
    currentPage.value = 1
    columns.value = createEmptyColumns()
    loadedImages.value = {}
    loadError.value = ''
}

async function loadCategories() {
    try {
        const result = await getPictureTagCategory()
        categories.value = Array.isArray(result.categoryList) ? result.categoryList.filter(Boolean) : []
    } catch {
        // Silently fail - categories are non-critical
    }
}

function loadRecommendPictures(current: string, pageSize: string) {
    if (typeof recommendPictures === 'function') {
        return recommendPictures({
            current,
            pageSize
        })
    }

    return queryPictures({
        current,
        pageSize
    })
}

async function loadPictures(reset = false) {
    if (loading.value) return
    if (!reset && !hasMore.value) return

    loading.value = true
    loadError.value = ''
    const nextPage = reset ? 1 : currentPage.value

    try {
        let result
        if (selectedCategory.value) {
            result = await queryPictures({
                current: String(nextPage),
                pageSize: String(PAGE_SIZE),
                category: selectedCategory.value
            })
        } else {
            result = await loadRecommendPictures(String(nextPage), String(PAGE_SIZE))
        }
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

async function refreshPage() {
    resetPictureState()
    await Promise.all([loadCategories(), loadPictures(true)])
}

function handleTabChange({ name }: { name: string }) {
    if (selectedCategory.value === name) return
    selectedCategory.value = name === 'recommend' ? '' : name
    resetPictureState()
    void loadPictures(true)
}

function reloadPictures() {
    resetPictureState()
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

function navigateToDetail(pictureId: string) {
    uni.navigateTo({
        url: `/pages/picture/detail?id=${pictureId}`
    })
}

function navigateToSearch() {
    uni.navigateTo({
        url: '/pages/search/index'
    })
}

function getErrorMessage(error: unknown) {
    if (error instanceof Error && error.message) return error.message
    return '图片加载失败，请稍后重试'
}

onLoad(() => {
    void refreshPage()
})

onPullDownRefresh(async () => {
    try {
        await refreshPage()
    } finally {
        uni.stopPullDownRefresh()
    }
})

onReachBottom(() => {
    void loadPictures()
})
</script>

<style lang="scss" scoped>
@import './index';
</style>
