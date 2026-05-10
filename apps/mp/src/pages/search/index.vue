<template>
    <view class="page">
        <view v-if="hasSearched && !inputExpanded" class="compact-bar" @tap="expandInput">
            <view class="compact-bar__left">
                <view class="compact-bar__icon-wrap">
                    <view class="compact-bar__icon"></view>
                </view>
                <view class="compact-bar__summary">
                    <text class="compact-bar__keyword">{{ searchSummaryText }}</text>
                    <text v-if="activeFilterText" class="compact-bar__filters">{{ activeFilterText }}</text>
                </view>
                <text v-if="total !== null" class="compact-bar__count">{{ total }} 条</text>
            </view>
            <view class="compact-bar__expand" hover-class="compact-bar__expand--hover">
                <view class="compact-bar__expand-icon"></view>
            </view>
        </view>

        <view v-if="!hasSearched || inputExpanded" class="search-panel">
            <view class="search-bar">
                <view class="search-bar__icon-wrap">
                    <view class="search-bar__icon"></view>
                </view>
                <input
                    v-model.trim="keyword"
                    class="search-bar__input"
                    confirm-type="search"
                    placeholder="搜索图片、标签、分类"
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

            <view class="search-actions">
                <text class="search-actions__hint">
                    {{ hasActiveCriteria ? `已选择 ${activeCriteriaCount} 个条件` : '可组合关键词、分类和标签' }}
                </text>
                <view
                    v-if="hasActiveCriteria"
                    class="search-actions__clear"
                    hover-class="search-actions__clear--hover"
                    @tap="handleResetCriteria"
                >
                    清空
                </view>
            </view>

            <view v-if="categorySuggestions.length" class="filter-group">
                <view class="filter-group__header">
                    <text class="filter-group__title">分类</text>
                    <text class="filter-group__meta">单选</text>
                </view>
                <scroll-view scroll-x class="chip-scroll" :show-scrollbar="false">
                    <view class="chip-row">
                        <view
                            v-for="category in categorySuggestions"
                            :key="category"
                            class="filter-chip"
                            :class="{ 'filter-chip--active': selectedCategory === category }"
                            hover-class="filter-chip--hover"
                            @tap="toggleCategory(category)"
                        >
                            {{ category }}
                        </view>
                    </view>
                </scroll-view>
            </view>

            <view v-if="tagSuggestions.length" class="filter-group">
                <view class="filter-group__header">
                    <text class="filter-group__title">标签</text>
                    <text class="filter-group__meta">最多 {{ MAX_SELECTED_TAGS }} 个</text>
                </view>
                <view class="chip-wrap">
                    <view
                        v-for="tag in tagSuggestions"
                        :key="tag"
                        class="filter-chip"
                        :class="{ 'filter-chip--active': isTagSelected(tag) }"
                        hover-class="filter-chip--hover"
                        @tap="toggleTag(tag)"
                    >
                        #{{ tag }}
                    </view>
                </view>
            </view>

            <view v-if="hasSearched" class="filter-collapse" hover-class="filter-collapse--hover" @tap="collapseInput">
                <text class="filter-collapse__text">收起</text>
                <view class="filter-collapse__icon"></view>
            </view>
        </view>

        <view v-if="(!hasSearched || inputExpanded) && searchHistory.length" class="history-panel">
            <view class="history-panel__header">
                <view class="filter-block__title-wrap">
                    <text class="filter-block__emoji">⌕</text>
                    <text class="history-panel__title">最近搜索</text>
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

        <view v-if="isInitialLoading" class="state loading-state">
            <view class="modern-loader">
                <view class="loader-circle loader-circle--1"></view>
                <view class="loader-circle loader-circle--2"></view>
                <view class="loader-circle loader-circle--3"></view>
            </view>
            <text class="state__text">正在搜索匹配图片...</text>
        </view>

        <view v-else-if="showErrorState" class="state empty-state">
            <view class="empty-state__icon-empty"></view>
            <text class="empty-state__title">搜索失败</text>
            <text class="empty-state__desc">{{ loadError }}</text>
            <view class="state-action-row">
                <view class="retry-button" hover-class="retry-button--hover" @tap="handleRetrySearch">重试</view>
                <view
                    v-if="hasActiveCriteria"
                    class="retry-button retry-button--ghost"
                    hover-class="retry-button--hover"
                    @tap="handleResetCriteria"
                >
                    清空条件
                </view>
            </view>
        </view>

        <view v-else-if="showNoResultState" class="state empty-state">
            <view class="empty-state__icon-empty"></view>
            <text class="empty-state__title">没有找到结果</text>
            <text class="empty-state__desc">换个关键词，或试试下面的推荐筛选</text>

            <view v-if="hotKeywords.length" class="recommend-panel">
                <view class="recommend-panel__header">
                    <text class="recommend-panel__title">换个词试试</text>
                    <text class="recommend-panel__meta">推荐</text>
                </view>
                <view class="chip-wrap">
                    <view
                        v-for="item in hotKeywords.slice(0, 6)"
                        :key="`empty-keyword-${item}`"
                        class="suggest-chip suggest-chip--keyword"
                        hover-class="suggest-chip--hover"
                        @tap="applyHotKeyword(item)"
                    >
                        {{ item }}
                    </view>
                </view>
            </view>

            <view v-if="categorySuggestions.length || tagSuggestions.length" class="recommend-panel">
                <view class="recommend-panel__header">
                    <text class="recommend-panel__title">推荐方向</text>
                    <text class="recommend-panel__meta">快速切换</text>
                </view>
                <view class="chip-wrap">
                    <view
                        v-for="category in categorySuggestions.slice(0, 4)"
                        :key="`empty-category-${category}`"
                        class="suggest-chip"
                        hover-class="suggest-chip--hover"
                        @tap="applyCategorySuggestion(category)"
                    >
                        {{ category }}
                    </view>
                    <view
                        v-for="tag in tagSuggestions.slice(0, 6)"
                        :key="`empty-tag-${tag}`"
                        class="suggest-chip suggest-chip--tag"
                        hover-class="suggest-chip--hover"
                        @tap="applyTagSuggestion(tag)"
                    >
                        #{{ tag }}
                    </view>
                </view>
            </view>

            <view class="state-action-row">
                <view class="retry-button" hover-class="retry-button--hover" @tap="handleRetrySearch">重新搜索</view>
                <view
                    v-if="hasActiveCriteria"
                    class="retry-button retry-button--ghost"
                    hover-class="retry-button--hover"
                    @tap="handleResetCriteria"
                >
                    清空条件
                </view>
            </view>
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
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app'
import { getPictureTagCategory, searchPictures } from '@/api/picture'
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
const MAX_SELECTED_TAGS = 5
const MAX_CATEGORY_SUGGESTIONS = 8
const MAX_TAG_SUGGESTIONS = 12
const MAX_KEYWORD_SUGGESTIONS = 8
const DEFAULT_HOT_KEYWORDS = ['风景', '壁纸', '头像', '动漫', '插画', '摄影', '科技', '治愈']

const keyword = ref('')
const selectedCategory = ref('')
const selectedTags = ref<string[]>([])
const availableCategories = ref<string[]>([])
const availableTags = ref<string[]>([])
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
const activeCriteriaCount = computed(
    () => (normalizedKeyword.value ? 1 : 0) + (selectedCategory.value ? 1 : 0) + selectedTags.value.length
)
const hasActiveCriteria = computed(() => activeCriteriaCount.value > 0)
const isInitialLoading = computed(() => loading.value && !hasPictures.value && hasSearched.value)
const showErrorState = computed(() => Boolean(loadError.value) && hasSearched.value && !hasPictures.value)
const showNoResultState = computed(() => hasSearched.value && !loading.value && !loadError.value && !hasPictures.value)
const footerText = computed(() => {
    if (loading.value) return '正在加载更多...'
    if (loadError.value) return '加载失败，点击重试'
    if (!hasMore.value) return '已经到底了'
    return '上拉加载更多'
})
const activeFilterText = computed(() => {
    const parts: string[] = []
    if (selectedCategory.value) parts.push(selectedCategory.value)
    if (selectedTags.value.length) parts.push(selectedTags.value.map(tag => `#${tag}`).join(' '))
    return parts.join(' · ')
})
const searchSummaryText = computed(() => {
    if (normalizedKeyword.value) return normalizedKeyword.value
    if (selectedCategory.value) return selectedCategory.value
    if (selectedTags.value.length === 1) return `#${selectedTags.value[0]}`
    if (selectedTags.value.length > 1) return `${selectedTags.value.length} 个标签`
    return '搜索结果'
})
const hotKeywords = computed(() =>
    uniqueTextList([...searchHistory.value.map(item => item.keyword), ...DEFAULT_HOT_KEYWORDS]).slice(
        0,
        MAX_KEYWORD_SUGGESTIONS
    )
)
const categorySuggestions = computed(() =>
    uniqueTextList([...searchHistory.value.map(item => item.category), ...availableCategories.value]).slice(
        0,
        MAX_CATEGORY_SUGGESTIONS
    )
)
const tagSuggestions = computed(() =>
    uniqueTextList([
        ...searchHistory.value.reduce<string[]>((allTags, item) => {
            allTags.push(...(item.tags || []))
            return allTags
        }, []),
        ...availableTags.value
    ]).slice(0, MAX_TAG_SUGGESTIONS)
)

function expandInput() {
    inputExpanded.value = true
}

function collapseInput() {
    inputExpanded.value = false
}

function createEmptyColumns(): WaterfallColumns {
    return [[], []]
}

function uniqueTextList(values: Array<string | undefined | null>) {
    return [...new Set(values.map(value => value?.trim()).filter((value): value is string => Boolean(value)))]
}

function createSearchParams(page: number): Partial<QueryPictureParams> {
    return {
        current: String(page),
        pageSize: String(PAGE_SIZE),
        ...(normalizedKeyword.value ? { searchText: normalizedKeyword.value } : {}),
        ...(selectedCategory.value ? { category: selectedCategory.value } : {}),
        ...(selectedTags.value.length ? { tags: [...selectedTags.value] } : {})
    }
}

function createCurrentHistoryItem(): SearchHistoryItem {
    return {
        keyword: normalizedKeyword.value,
        category: selectedCategory.value,
        tags: [...selectedTags.value]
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

async function loadSuggestions() {
    try {
        const result = await getPictureTagCategory()
        availableCategories.value = Array.isArray(result.categoryList) ? uniqueTextList(result.categoryList) : []
        availableTags.value = Array.isArray(result.tagList) ? uniqueTextList(result.tagList) : []
    } catch {
        availableCategories.value = []
        availableTags.value = []
    }
}

async function loadPictures(reset = false) {
    if (loading.value) return
    if (!hasActiveCriteria.value) return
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
    if (!hasActiveCriteria.value) return
    saveSearchHistoryItem(createCurrentHistoryItem())
    syncSearchHistory()
}

function runSearch() {
    persistCurrentSearch()
    resetResults()
    hasSearched.value = true
    inputExpanded.value = false
    void loadPictures(true)
}

function handleSearch() {
    if (!hasActiveCriteria.value) {
        uni.showToast({
            title: '请输入关键词或选择分类/标签',
            icon: 'none'
        })
        return
    }

    runSearch()
}

function handleRetrySearch() {
    if (!hasActiveCriteria.value) {
        handleResetCriteria()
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

function handleResetCriteria() {
    keyword.value = ''
    selectedCategory.value = ''
    selectedTags.value = []
    hasSearched.value = false
    inputExpanded.value = false
    resetResults()
}

function toggleCategory(category: string) {
    selectedCategory.value = selectedCategory.value === category ? '' : category
}

function toggleTag(tag: string) {
    if (isTagSelected(tag)) {
        selectedTags.value = selectedTags.value.filter(item => item !== tag)
        return
    }

    if (selectedTags.value.length >= MAX_SELECTED_TAGS) {
        uni.showToast({
            title: `最多选择 ${MAX_SELECTED_TAGS} 个标签`,
            icon: 'none'
        })
        return
    }

    selectedTags.value = [...selectedTags.value, tag]
}

function isTagSelected(tag: string) {
    return selectedTags.value.includes(tag)
}

function applySearchHistory(item: SearchHistoryItem) {
    keyword.value = item.keyword
    selectedCategory.value = item.category
    selectedTags.value = [...(item.tags || [])]
    runSearch()
}

function applyHotKeyword(value: string) {
    keyword.value = value
    selectedCategory.value = ''
    selectedTags.value = []
    runSearch()
}

function applyCategorySuggestion(category: string) {
    keyword.value = ''
    selectedCategory.value = category
    selectedTags.value = []
    runSearch()
}

function applyTagSuggestion(tag: string) {
    keyword.value = ''
    selectedCategory.value = ''
    selectedTags.value = [tag]
    runSearch()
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
    const parts: string[] = []
    if (item.keyword) parts.push(item.keyword)
    if (item.category) parts.push(item.category)
    if (item.tags?.length)
        parts.push(
            item.tags
                .slice(0, 2)
                .map(tag => `#${tag}`)
                .join(' ')
        )
    return parts.join(' · ') || '搜索条件'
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

function getPictureTitle(picture: PictureItem & { name?: string }) {
    if (picture.name) return picture.name
    const filename = picture.filename?.replace(/\.[^/.]+$/, '')
    return filename || picture.introduction || '未命名图片'
}

function getVisibleTags(picture: PictureItem) {
    return (picture.tags || []).slice(0, 3)
}

function navigateToDetail(pictureId: string) {
    uni.navigateTo({
        url: `/pages/picture/detail/index?id=${pictureId}`
    })
}

function getErrorMessage(error: unknown, fallback = '搜索失败') {
    if (error instanceof Error && error.message) return error.message
    return fallback
}

onLoad(() => {
    syncSearchHistory()
    void loadSuggestions()
})

onShow(() => {
    syncSearchHistory()
})

onPullDownRefresh(async () => {
    try {
        syncSearchHistory()
        await loadSuggestions()
        if (hasActiveCriteria.value && hasSearched.value) {
            resetResults()
            await loadPictures(true)
        }
    } finally {
        uni.stopPullDownRefresh()
    }
})

onReachBottom(() => {
    if (hasActiveCriteria.value && hasSearched.value) {
        void loadPictures()
    }
})
</script>

<style lang="scss" scoped>
@import './index';
</style>
