<template>
    <view class="page">
        <view class="top-entry">
            <view class="search-entry" hover-class="search-entry--hover" @tap="navigateToSearch">
                <image class="search-entry__icon" :src="searchIcon" />
                <text class="search-entry__placeholder">搜索您喜欢的图片</text>
            </view>
            <view class="message-entry" hover-class="message-entry--hover" @tap="navigateToMessages">
                <image class="message-entry__icon" :src="bellIcon" />
                <view v-if="hasUnread" class="message-entry__dot"></view>
            </view>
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

        <view v-if="isInitialLoading" class="waterfall skeleton" aria-label="正在加载图片">
            <view v-for="(heights, columnIndex) in skeletonColumns" :key="columnIndex" class="waterfall__column">
                <view v-for="height in heights" :key="height" class="picture-card" aria-hidden="true">
                    <view class="skeleton__image shimmer" :style="{ height: height + 'rpx' }" />
                    <view class="skeleton__body">
                        <view class="skeleton__line" />
                        <view class="skeleton__line skeleton__line--short" />
                    </view>
                </view>
            </view>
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
                        <view
                            v-if="imageStates[item.picture.id]?.status === 'failed'"
                            class="picture-card__image-error"
                        >
                            图片暂不可用
                        </view>
                        <template v-else>
                            <view
                                v-if="imageStates[item.picture.id]?.status !== 'loaded'"
                                class="picture-card__image-placeholder shimmer"
                            />
                            <image
                                class="picture-card__image"
                                :class="{
                                    'picture-card__image--loaded': imageStates[item.picture.id]?.status === 'loaded'
                                }"
                                :src="getImageUrl(item.picture)"
                                mode="aspectFill"
                                lazy-load
                                @load="onImageLoad(item.picture.id)"
                                @error="onImageError(item.picture)"
                            />
                        </template>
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
            <view v-if="loading" class="footer-state__spinner" aria-hidden="true" />
            <text>{{ footerText }}</text>
        </view>

        <app-tabbar :current="0" />
    </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onHide, onLoad, onPageScroll, onPullDownRefresh, onReachBottom, onShow, onUnload } from '@dcloudio/uni-app'
import { getUnreadMessages } from '@/api/message'
import { getPictureTagCategory, recommendPictures, queryPictures } from '@/api/picture'
import type { PageRequest, PictureItem, RecommendationPage } from '@/api/types'
import { MESSAGE_CHANGED_EVENT } from '@/constants/api'
import { hasUnreadMessages } from '@/pages/message/core/state'
import { appendWaterfallItems, type WaterfallColumns } from './waterfall'

function buildDataUri(svg: string) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
const searchIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`
const searchIcon = buildDataUri(searchIconSvg)

const bellIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`
const bellIcon = buildDataUri(bellIconSvg)

const PAGE_SIZE = 12
const COLUMN_WIDTH_RPX = 342
const MAX_PAGE_ATTEMPTS = 3
const LOAD_MORE_MARGIN = 600
const SCROLL_CHECK_INTERVAL = 160
const skeletonColumns = [
    [320, 230],
    [248, 356]
]
const UNREAD_QUERY: PageRequest = {
    current: '1',
    pageSize: '1'
}

const categories = ref<string[]>([])
const selectedCategory = ref('')
const activeTab = ref('recommend')

const columns = ref<WaterfallColumns>(createEmptyColumns())
let feedId: string | undefined
let cursor: number | undefined
let generation = 0
const feedEnded = ref(false)
let currentPage = 1
const pictureIds = new Set<string>()
const loading = ref(false)
const isFirstLoad = ref(true)
const loadError = ref('')
interface ImageState {
    status: 'loading' | 'loaded' | 'failed'
    original?: boolean
}
const imageStates = ref<Record<string, ImageState>>({})
const hasUnread = ref(false)
const pageVisible = ref(false)
let lastScrollCheck = 0

function onImageLoad(id: string) {
    imageStates.value[id] = { ...imageStates.value[id], status: 'loaded' }
}

function onImageError(picture: PictureItem) {
    const original = imageStates.value[picture.id]?.original
    if (!original && picture.thumbnailUrl && picture.url && picture.thumbnailUrl !== picture.url) {
        imageStates.value[picture.id] = { status: 'loading', original: true }
        return
    }
    imageStates.value[picture.id] = { status: 'failed', original }
}

const hasPictures = computed(() => columns.value.some(column => column.length > 0))
const hasMore = computed(() => !feedEnded.value)
const isInitialLoading = computed(() => isFirstLoad.value || (loading.value && !hasPictures.value))
const footerText = computed(() => {
    if (loading.value) return '正在加载更多...'
    if (loadError.value) return '加载失败，点击重试'
    if (!hasMore.value) return '已经到底了'
    return '加载更多'
})

function createEmptyColumns(): WaterfallColumns {
    return [[], []]
}

function resetPictureState() {
    generation++
    loading.value = false
    feedId = undefined
    cursor = undefined
    feedEnded.value = false
    currentPage = 1
    pictureIds.clear()
    isFirstLoad.value = true
    lastScrollCheck = 0
    columns.value = createEmptyColumns()
    imageStates.value = {}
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

async function refreshUnreadState() {
    try {
        const result = await getUnreadMessages(UNREAD_QUERY)
        hasUnread.value = hasUnreadMessages(result.total)
    } catch {
        hasUnread.value = false
    }
}

function fetchPicturePage(): Promise<RecommendationPage> {
    const page = { current: String(currentPage), pageSize: String(PAGE_SIZE) }
    if (selectedCategory.value) {
        return queryPictures({ ...page, category: selectedCategory.value }, false)
    }
    return recommendPictures({ ...page, feedId, cursor }, false)
}

async function loadPictures(): Promise<void> {
    if (loading.value || !hasMore.value) return

    loading.value = true
    loadError.value = ''
    const requestGeneration = generation

    try {
        for (let attempt = 0; attempt < MAX_PAGE_ATTEMPTS; attempt++) {
            const result = await fetchPicturePage()
            if (requestGeneration !== generation) return
            if (result.expired) {
                if (!feedId) throw new Error('推荐加载失败，请重试')
                // Reopen the feed without removing cards already on screen.
                feedId = undefined
                cursor = undefined
                currentPage = 1
                continue
            }

            const pictures = Array.isArray(result.list) ? result.list : []
            if (result.feedId && result.nextCursor !== undefined) {
                feedEnded.value =
                    result.nextCursor === null || (feedId === result.feedId && cursor === result.nextCursor)
                feedId = result.feedId
                cursor = result.nextCursor ?? undefined
            } else {
                feedEnded.value = pictures.length === 0 || currentPage * PAGE_SIZE >= Number(result.total)
            }
            currentPage++

            const newPictures = pictures.filter(picture => {
                if (pictureIds.has(picture.id)) return false
                pictureIds.add(picture.id)
                return true
            })
            if (newPictures.length) {
                columns.value = appendWaterfallItems(newPictures, columns.value, COLUMN_WIDTH_RPX)
                break
            }
            if (feedEnded.value) break
        }
    } catch (error) {
        if (requestGeneration === generation) loadError.value = getErrorMessage(error)
    } finally {
        if (requestGeneration === generation) {
            loading.value = false
            isFirstLoad.value = false
        }
    }
}

async function refreshPage() {
    resetPictureState()
    await Promise.all([loadCategories(), loadPictures()])
}

function handleTabChange({ name }: { name: string }) {
    const category = name === 'recommend' ? '' : name
    if (selectedCategory.value === category) return
    selectedCategory.value = category
    resetPictureState()
    void loadPictures()
}

function reloadPictures() {
    resetPictureState()
    void loadPictures()
}

function loadMoreAutomatically() {
    if (pageVisible.value && !loadError.value) void loadPictures()
}

function checkFooterDistance() {
    if (!pageVisible.value || !hasPictures.value || !hasMore.value || loading.value || loadError.value) return
    const now = Date.now()
    if (now - lastScrollCheck < SCROLL_CHECK_INTERVAL) return
    lastScrollCheck = now

    const requestGeneration = generation
    const query = uni.createSelectorQuery()
    query.select('.footer-state').boundingClientRect()
    query.selectViewport().boundingClientRect()
    query.exec(([footer, viewport]) => {
        if (requestGeneration !== generation || !footer || !viewport) return
        if (footer.top <= viewport.height + LOAD_MORE_MARGIN) loadMoreAutomatically()
    })
}

function handleFooterTap() {
    void loadPictures()
}

function getImageUrl(picture: PictureItem) {
    return imageStates.value[picture.id]?.original ? picture.url : picture.thumbnailUrl || picture.url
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
        url: `/pages/picture/detail/index?id=${pictureId}`
    })
}

function navigateToSearch() {
    uni.navigateTo({
        url: '/pages/search/index'
    })
}

function navigateToMessages() {
    uni.navigateTo({
        url: '/pages/message/index'
    })
}

function getErrorMessage(error: unknown) {
    if (error instanceof Error && error.message) return error.message
    return '图片加载失败，请稍后重试'
}

function handleMessageChanged() {
    void refreshUnreadState()
}

onLoad(() => {
    uni.$on(MESSAGE_CHANGED_EVENT, handleMessageChanged)
    void refreshUnreadState()
    void refreshPage()
})

onShow(() => {
    pageVisible.value = true
    void refreshUnreadState()
})

onHide(() => {
    pageVisible.value = false
})

onPullDownRefresh(async () => {
    try {
        await Promise.all([refreshPage(), refreshUnreadState()])
    } finally {
        uni.stopPullDownRefresh()
    }
})

onPageScroll(checkFooterDistance)
onReachBottom(loadMoreAutomatically)

onUnload(() => {
    pageVisible.value = false
    generation++
    uni.$off(MESSAGE_CHANGED_EVENT, handleMessageChanged)
})
</script>

<style lang="scss" scoped>
@import './index';
</style>
