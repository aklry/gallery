<template>
    <view class="page">
        <!-- ── Compact bar (results mode) ── -->
        <view v-if="hasSearched && !inputExpanded" class="compact-bar" @tap="expandInput">
            <view class="compact-bar__left">
                <view class="compact-bar__icon-wrap">
                    <view class="compact-bar__icon"></view>
                </view>
                <text class="compact-bar__keyword">{{ normalizedKeyword }}</text>
                <text v-if="total !== null" class="compact-bar__count">{{ total }} 张</text>
            </view>
            <view class="compact-bar__expand" hover-class="compact-bar__expand--hover">
                <view class="compact-bar__expand-icon"></view>
            </view>
        </view>

        <!-- ── Search input (edit mode) ── -->
        <view v-if="!hasSearched || inputExpanded" class="search-panel">
            <view class="search-bar">
                <view class="search-bar__icon-wrap">
                    <view class="search-bar__icon"></view>
                </view>
                <input
                    v-model.trim="keyword"
                    class="search-bar__input"
                    confirm-type="search"
                    placeholder="搜索图片..."
                    :focus="autoFocus"
                    @focus="autoFocus = false"
                    @confirm="handleSearch"
                />
                <view v-if="keyword" class="search-bar__clear" @tap="handleClearKeyword">
                    <view class="search-bar__clear-icon"></view>
                </view>
                <view class="search-bar__submit" hover-class="search-bar__submit--hover" @tap="handleSearch">
                    搜索
                </view>
            </view>

            <!-- Collapse button when results exist -->
            <view v-if="hasSearched" class="filter-collapse" hover-class="filter-collapse--hover" @tap="collapseInput">
                <text class="filter-collapse__text">收起</text>
                <view class="filter-collapse__icon"></view>
            </view>
        </view>

        <!-- ── Search History (only in edit mode) ── -->
        <view v-if="(!hasSearched || inputExpanded) && searchHistory.length" class="history-panel">
            <view class="history-panel__header">
                <view class="filter-block__title-wrap">
                    <text class="filter-block__emoji">🕐</text>
                    <text class="history-panel__title">搜索历史</text>
                </view>
                <view
                    class="history-panel__action"
                    hover-class="history-panel__action--hover"
                    @tap="handleClearHistory"
                >
                    清空
                </view>
            </view>
            <view class="history-panel__list">
                <view
                    v-for="(item, index) in searchHistory"
                    :key="getSearchHistoryKey(item)"
                    class="history-chip"
                    hover-class="history-chip--hover"
                    @tap="applySearchHistory(item)"
                >
                    <text class="history-chip__text">{{ formatSearchHistory(item) }}</text>
                    <view class="history-chip__delete" @tap.stop="handleDeleteHistoryItem(index)">
                        <view class="history-chip__delete-icon"></view>
                    </view>
                </view>
            </view>
        </view>

        <!-- ── Loading / Empty / Results ── -->
        <view v-if="isInitialLoading" class="state loading-state">
            <view class="modern-loader">
                <view class="loader-circle loader-circle--1"></view>
                <view class="loader-circle loader-circle--2"></view>
                <view class="loader-circle loader-circle--3"></view>
            </view>
            <text class="state__text">正在搜索匹配图片...</text>
        </view>

        <view v-else-if="showEmptyPrompt" class="state empty-state">
            <view class="empty-state__icon-search"></view>
            <text class="empty-state__title">发现好图</text>
            <text class="empty-state__desc">输入关键词查找图片</text>
        </view>

        <view v-else-if="!hasPictures" class="state empty-state">
            <view class="empty-state__icon-empty"></view>
            <text class="empty-state__title">{{ loadError ? '搜索失败' : '未找到匹配图片' }}</text>
            <text class="empty-state__desc">{{ loadError || '换个关键词试试' }}</text>
            <view class="retry-button" @tap="handleRetrySearch">{{ loadError ? '重试' : '重新搜索' }}</view>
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
    </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import { searchPictures } from '@/api/picture'
import type { PictureItem, QueryPictureParams } from '@/api/types'
import {
    clearSearchHistory,
    readSearchHistory,
    saveSearchHistoryItem,
    type SearchHistoryItem
} from '@/services/search-history'
import { appendWaterfallItems, type WaterfallColumns } from '../index/waterfall'

const PAGE_SIZE = 12
const COLUMN_WIDTH_RPX = 342

const keyword = ref('')
const searchHistory = ref<SearchHistoryItem[]>(readSearchHistory())
const autoFocus = ref(true)
const inputExpanded = ref(false)

const columns = ref<WaterfallColumns>(createEmptyColumns())
const currentPage = ref(1)
const total = ref<number | null>(null)
const loading = ref(false)
const hasSearched = ref(false)
const loadError = ref('')
const loadedImages = ref<Record<string, boolean>>({})

const normalizedKeyword = computed(() => keyword.value.trim())
const loadedCount = computed(() => columns.value.reduce((count, column) => count + column.length, 0))
const hasPictures = computed(() => loadedCount.value > 0)
const hasMore = computed(() => total.value === null || loadedCount.value < total.value)
const isInitialLoading = computed(() => loading.value && !hasPictures.value && hasSearched.value)
const showEmptyPrompt = computed(() => !hasSearched.value && !loading.value)
const footerText = computed(() => {
    if (loading.value) return '正在加载更多...'
    if (loadError.value) return '加载失败，点击重试'
    if (!hasMore.value) return '已经到底了'
    return '上拉加载更多'
})

function expandInput() {
    inputExpanded.value = true
}

function collapseInput() {
    inputExpanded.value = false
}

function createEmptyColumns(): WaterfallColumns {
    return [[], []]
}

function createSearchParams(page: number): Partial<QueryPictureParams> {
    return {
        current: String(page),
        pageSize: String(PAGE_SIZE),
        ...(normalizedKeyword.value ? { searchText: normalizedKeyword.value } : {})
    }
}

function resetResults() {
    total.value = null
    currentPage.value = 1
    columns.value = createEmptyColumns()
    loadError.value = ''
    loadedImages.value = {}
}

function syncSearchHistory() {
    searchHistory.value = readSearchHistory()
}

async function loadPictures(reset = false) {
    if (loading.value) return
    if (!normalizedKeyword.value) return
    if (!reset && !hasMore.value) return

    loading.value = true
    loadError.value = ''
    const nextPage = reset ? 1 : currentPage.value

    try {
        const result = await searchPictures(createSearchParams(nextPage))
        const pictures = Array.isArray(result.list) ? result.list : []

        total.value = Number(result.total || 0)
        columns.value = appendWaterfallItems(pictures, reset ? createEmptyColumns() : columns.value, COLUMN_WIDTH_RPX)
        currentPage.value = nextPage + 1
    } catch (error) {
        loadError.value = getErrorMessage(error, '搜索失败')
        if (hasPictures.value) {
            uni.showToast({
                title: loadError.value,
                icon: 'none'
            })
        }
    } finally {
        loading.value = false
        hasSearched.value = true
    }
}

function persistCurrentSearch() {
    if (!normalizedKeyword.value) return
    saveSearchHistoryItem({
        keyword: normalizedKeyword.value,
        category: '',
        tags: []
    })
    syncSearchHistory()
}

function handleSearch() {
    if (!normalizedKeyword.value) {
        uni.showToast({
            title: '请输入搜索关键词',
            icon: 'none'
        })
        return
    }

    persistCurrentSearch()
    resetResults()
    hasSearched.value = true
    inputExpanded.value = false
    void loadPictures(true)
}

function handleRetrySearch() {
    if (!normalizedKeyword.value) {
        hasSearched.value = false
        inputExpanded.value = false
        return
    }

    resetResults()
    hasSearched.value = true
    void loadPictures(true)
}

function handleFooterTap() {
    if (loading.value) return

    if (loadError.value) {
        void loadPictures()
        return
    }

    if (hasMore.value) {
        void loadPictures()
    }
}

function handleClearKeyword() {
    keyword.value = ''
}

function resetCriteria() {
    keyword.value = ''
    hasSearched.value = false
    inputExpanded.value = false
    resetResults()
}

function applySearchHistory(item: SearchHistoryItem) {
    keyword.value = item.keyword
    persistCurrentSearch()
    resetResults()
    hasSearched.value = true
    inputExpanded.value = false
    void loadPictures(true)
}

function handleClearHistory() {
    clearSearchHistory()
    syncSearchHistory()
}

function handleDeleteHistoryItem(index: number) {
    const history = readSearchHistory()
    history.splice(index, 1)
    uni.setStorageSync('cloud-gallery:search-history', history)
    syncSearchHistory()
}

function getSearchHistoryKey(item: SearchHistoryItem) {
    return JSON.stringify(item)
}

function formatSearchHistory(item: SearchHistoryItem) {
    return item.keyword || ''
}

function onImageLoad(id: string | number) {
    loadedImages.value[String(id)] = true
}

function isImageLoaded(id: string | number) {
    return Boolean(loadedImages.value[String(id)])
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

function getErrorMessage(error: unknown, fallback = '搜索失败') {
    if (error instanceof Error && error.message) return error.message
    return fallback
}

onLoad(() => {
    syncSearchHistory()
})

onReachBottom(() => {
    if (normalizedKeyword.value) {
        void loadPictures()
    }
})
</script>

<style lang="scss" scoped>
@import './index';
</style>
