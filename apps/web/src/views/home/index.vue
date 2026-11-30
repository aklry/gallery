<script setup lang="ts">
import { DownloadOutlined, EyeOutlined, LikeOutlined, LoadingOutlined, StarOutlined } from '@ant-design/icons-vue'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { LazyImg, Waterfall } from 'vue-waterfall-plugin-next'
import 'vue-waterfall-plugin-next/dist/style.css'
import usePictureStore from '@/store/modules/picture'
import TagBars from './components/tag-bars/index.vue'
import Tabs from './components/tabs/index.vue'
import { resolveHomeDisplayState } from './display-state'
import useHomeHooks from './hooks'

const pictureStore = usePictureStore()
const { tag_category, tag_category_loaded } = storeToRefs(pictureStore)
const containerRef = ref<HTMLDivElement | null>(null)
const sentinelRef = ref<HTMLDivElement | null>(null)
const waterfallRef = ref<InstanceType<typeof Waterfall> | null>(null)
const waterfallReady = ref(false)
const waterfallItemWidth = computed(() => {
    const width = waterfallRef.value?.colWidth
    return width && width > 0 ? `${width}px` : undefined
})
const thumbnailLoadOptions = {
    error: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    log: false
}
const {
    dataList,
    changeTabs,
    changeTags,
    clickPicture,
    handleSearchPicture,
    searchParams,
    loading,
    noMore,
    initializeHomeFeed,
    backToTopVisible,
    scrollToTop
} = useHomeHooks(containerRef, sentinelRef)

const displayState = computed(() =>
    resolveHomeDisplayState({
        loading: loading.value,
        hasData: dataList.value.length > 0
    })
)

watch(displayState, state => {
    if (state !== 'content') waterfallReady.value = false
})

const getPlaceholderColor = (color?: string) => {
    const hex = color?.trim().match(/^(?:#|0x)?([\da-f]{6})$/i)?.[1]
    return hex ? `#${hex}` : undefined
}

const getPlaceholderRatio = (width: number, height: number) => {
    const ratio = height / width
    return width > 0 && height > 0 && Number.isFinite(ratio) && ratio > 0 ? ratio : 1
}

onMounted(() => {
    void initializeHomeFeed()
    if (!tag_category_loaded.value) {
        void pictureStore.getTagCategory()
    }
})

const handleMouseMove = (e: MouseEvent) => {
    const card = e.currentTarget as HTMLElement
    if (!card) return

    requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect()
        const x = e.clientX - rect.left
        const y = e.clientY - rect.top
        const xPct = (x / rect.width - 0.5) * 2
        const yPct = (y / rect.height - 0.5) * 2
        const intensity = 10
        const rotateX = yPct * -intensity
        const rotateY = xPct * intensity

        card.style.setProperty('--rx', `${rotateX}deg`)
        card.style.setProperty('--ry', `${rotateY}deg`)
    })
}

const handleMouseLeave = (e: MouseEvent) => {
    const card = e.currentTarget as HTMLElement
    if (!card) return

    card.style.setProperty('--rx', '0deg')
    card.style.setProperty('--ry', '0deg')
}
</script>

<template>
    <div class="home h-full overflow-scroll" ref="containerRef">
        <div class="search-hero">
            <h1 class="hero-title"><span class="gradient-text">探索</span>与发现海量灵感</h1>
            <p class="hero-subtitle">在这里找到高质量图片内容，激发你的下一次创作</p>
            <div class="input-search-wrapper">
                <a-input-search
                    allow-clear
                    class="custom-search"
                    placeholder="例如：风景、人物、赛博朋克..."
                    size="large"
                    enterButton="搜索"
                    @search="handleSearchPicture"
                />
            </div>
        </div>

        <div class="main-content">
            <tabs :tag_category="tag_category" @changeTabs="changeTabs" />
            <tag-bars :tag_category="tag_category" :selected-tags="searchParams.tags ?? []" @changeTags="changeTags" />

            <div v-if="displayState !== 'empty'" class="home-feed" :aria-busy="!waterfallReady">
                <div v-if="!waterfallReady" class="home-feed__skeleton" aria-hidden="true">
                    <div v-for="card in 4" :key="card" class="home-feed__placeholder"></div>
                </div>
                <Waterfall
                    v-if="displayState === 'content'"
                    ref="waterfallRef"
                    :class="{ 'home-feed__waterfall--pending': !waterfallReady }"
                    :style="{ '--home-waterfall-item-width': waterfallItemWidth }"
                    :list="dataList"
                    :width="300"
                    :animation-cancel="true"
                    :delay="32"
                    :pos-duration="0"
                    :load-props="thumbnailLoadOptions"
                    @after-render="waterfallReady = true"
                >
                    <template #default="{ item }: { item: API.ShowPictureModelVo }">
                        <div
                            class="picture-card"
                            @click="clickPicture(item.id)"
                            @mousemove="handleMouseMove"
                            @mouseleave="handleMouseLeave"
                        >
                            <div
                                class="picture-card__cover"
                                :class="{ 'picture-card__cover--has-thumbnail': item.thumbnailUrl }"
                                :style="{ '--picture-placeholder-color': getPlaceholderColor(item.color) }"
                            >
                                <LazyImg
                                    :url="item.thumbnailUrl"
                                    :ratio="getPlaceholderRatio(item.width, item.height)"
                                />
                                <div class="picture-card__overlay">
                                    <div class="overlay-bottom">
                                        <div class="main-info">
                                            <span class="category">{{ item.category || '默认' }}</span>
                                        </div>
                                        <div class="stats-row">
                                            <div class="stat-item" title="点赞">
                                                <LikeOutlined />
                                                <span>{{ item.likeNumber ?? 0 }}</span>
                                            </div>
                                            <div class="stat-item" title="收藏">
                                                <StarOutlined />
                                                <span>{{ item.collectionNumber ?? 0 }}</span>
                                            </div>
                                            <div class="stat-item" title="浏览">
                                                <EyeOutlined />
                                                <span>{{ item.viewNumber ?? 0 }}</span>
                                            </div>
                                            <div class="stat-item" title="下载">
                                                <DownloadOutlined />
                                                <span>{{ item.downloadNumber ?? 0 }}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </template>
                </Waterfall>
            </div>

            <template v-if="displayState === 'content'">
                <div ref="sentinelRef" class="load-more-sentinel">
                    <div v-if="loading" class="load-more-indicator">
                        <LoadingOutlined class="load-more-icon" />
                        <span>加载中...</span>
                    </div>
                    <div v-else-if="noMore" class="load-more-indicator load-more-end">
                        <span>没有更多图片了</span>
                    </div>
                </div>
            </template>

            <template v-else-if="displayState === 'empty'">
                <a-empty description="暂无数据" class="mt-20" />
            </template>
        </div>

        <Transition name="home-back-to-top">
            <button
                v-show="backToTopVisible"
                type="button"
                class="home-back-to-top"
                aria-label="回到顶部"
                title="回到顶部"
                @click="scrollToTop"
            >
                <svg
                    class="home-back-to-top__rocket"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <path d="M12 2C9.5 6 8 10 8 14l4 1 4-1c0-4-1.5-8-4-11z" />
                    <circle cx="12" cy="8.5" r="1.2" fill="currentColor" opacity="0.25" />
                    <path d="M8 14l-3 4 2-1" />
                    <path d="M16 14l3 4-2-1" />
                    <g class="rocket-flame">
                        <path class="flame-core" d="M12 15v7" />
                        <path class="flame-outer" d="M10.5 17l1.5 5 1.5-5" />
                    </g>
                </svg>
                <span class="home-back-to-top__glow" aria-hidden="true"></span>
            </button>
        </Transition>
    </div>
</template>

<style scoped lang="scss">
@use './css/index' as *;
</style>
