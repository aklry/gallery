import { ref, reactive, watch, onMounted, onBeforeUnmount, nextTick, type Ref } from 'vue'
import { pictureControllerGetPictureByPageVoV1, pictureControllerRecommendPicturesV1 } from '@/api/picture'
import ryRequest from '@/services'

const useHomeHooks = (containerRef: Ref<HTMLDivElement | null>, sentinelRef: Ref<HTMLDivElement | null>) => {
    const dataList = ref<API.ShowPictureModelVo[]>([])
    const total = ref<number>(0)
    const hasUserScrolled = ref(false)
    const backToTopVisible = ref(false)
    const searchParams = reactive<API.QueryPictureDto>({
        current: '1',
        pageSize: '20',
        sortField: 'createTime',
        sortOrder: 'desc'
    })
    const loading = ref(true)
    const failedPage = ref<string>()
    const noMore = ref(false)
    const feedId = ref<string>()
    const expired = ref(false)
    let cursor: number | undefined
    let requestId = 0
    let observer: IntersectionObserver | null = null
    let lastSentinelEl: HTMLDivElement | null = null

    const fetchData = async (current = '1') => {
        const id = ++requestId
        failedPage.value = undefined
        loading.value = true
        const criteria = { ...searchParams, current }
        const options = { cancelGroup: 'homeFeed' }
        try {
            const replace = current === '1'
            const seen = new Set(replace ? [] : dataList.value.map(picture => picture.id))
            const newPictures: API.ShowPictureModelVo[] = []
            const filtered = criteria.category || criteria.tags?.length || criteria.searchText
            const pageSize = criteria.pageSize
            let page = Number(current)

            do {
                const pageNumber = String(page)
                const { data }: { data: API.RecommendPicturePage } = filtered
                    ? await pictureControllerGetPictureByPageVoV1({ ...criteria, current: pageNumber }, options)
                    : await pictureControllerRecommendPicturesV1(
                          { current: pageNumber, pageSize, scene: 'home', feedId: feedId.value, cursor },
                          options
                      )
                if (id !== requestId) return

                if (data.expired) {
                    expired.value = true
                    noMore.value = true
                    return
                }
                feedId.value = data.feedId
                cursor = data.nextCursor ?? undefined
                searchParams.current = pageNumber
                total.value = data.total
                noMore.value =
                    data.nextCursor === undefined
                        ? data.list.length === 0 || page * Number(pageSize) >= data.total
                        : data.nextCursor === null
                for (const picture of data.list) {
                    if (seen.has(picture.id)) continue
                    seen.add(picture.id)
                    newPictures.push(picture)
                }
                page += 1
            } while (newPictures.length === 0 && !noMore.value)

            if (replace) {
                dataList.value = newPictures
            } else if (newPictures.length > 0) {
                dataList.value = dataList.value.concat(newPictures)
            }
        } catch (error) {
            if (id === requestId && !ryRequest.isCancel(error)) failedPage.value = current
        } finally {
            if (id === requestId) loading.value = false
        }
    }

    const initializeHomeFeed = (filters: Pick<API.QueryPictureDto, 'searchText' | 'category' | 'tags'>) => {
        feedId.value = undefined
        cursor = undefined
        expired.value = false
        Object.assign(searchParams, {
            current: '1',
            searchText: filters.searchText,
            category: filters.category,
            tags: filters.tags
        })
        dataList.value = []
        total.value = 0
        noMore.value = false
        if (containerRef.value) containerRef.value.scrollTop = 0
        updateScrollState()
        return fetchData()
    }

    const getBackToTopThreshold = () => {
        const viewportHeight = containerRef.value?.clientHeight || window.innerHeight
        return Math.max(Math.round(viewportHeight * 0.45), 320)
    }

    const updateScrollState = () => {
        if (!containerRef.value) return

        const scrollTop = containerRef.value.scrollTop
        hasUserScrolled.value = scrollTop > 0
        backToTopVisible.value = scrollTop >= getBackToTopThreshold()
    }

    const handleContainerScroll = () => {
        updateScrollState()
    }

    const loadMore = () => {
        if (loading.value || noMore.value || failedPage.value) return
        const newPage = (parseInt(searchParams.current as string, 10) + 1).toString()
        return fetchData(newPage)
    }

    const fillViewport = () => {
        const container = containerRef.value
        if (container && container.clientHeight > 0 && container.scrollHeight <= container.clientHeight + 1) {
            return loadMore()
        }
    }

    const scrollToTop = () => {
        const container = containerRef.value
        if (!container) return

        container.scrollTo({
            top: 0,
            behavior: 'smooth'
        })
    }

    const setupObserver = () => {
        // 只在 sentinel 元素真正变化时才重建 observer，避免重复触发
        if (sentinelRef.value === lastSentinelEl && observer) return

        if (observer) observer.disconnect()
        lastSentinelEl = null
        if (!sentinelRef.value || !containerRef.value || typeof IntersectionObserver === 'undefined') return

        lastSentinelEl = sentinelRef.value

        observer = new IntersectionObserver(
            entries => {
                if (entries[0].isIntersecting && hasUserScrolled.value && !loading.value && !noMore.value) {
                    loadMore()
                }
            },
            {
                root: containerRef.value,
                rootMargin: '0px 0px 200px 0px',
                threshold: 0
            }
        )
        observer.observe(sentinelRef.value)
    }

    onMounted(async () => {
        await nextTick()
        containerRef.value?.addEventListener('scroll', handleContainerScroll)
        setupObserver()
        updateScrollState()
    })

    watch(sentinelRef, setupObserver, { flush: 'post' })

    onBeforeUnmount(() => {
        containerRef.value?.removeEventListener('scroll', handleContainerScroll)
        requestId++
        if (observer) {
            observer.disconnect()
            observer = null
        }
    })

    return {
        dataList,
        containerRef,
        total,
        searchParams,
        loading,
        noMore,
        backToTopVisible,
        loadMore,
        fillViewport,
        failedPage,
        expired,
        feedId,
        initializeHomeFeed,
        fetchData,
        scrollToTop
    }
}
export default useHomeHooks
