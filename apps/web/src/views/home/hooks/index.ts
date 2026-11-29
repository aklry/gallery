import { ref, reactive, watch, onMounted, onBeforeUnmount, nextTick, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { pictureControllerGetPictureByPageVoV1, pictureControllerRecommendPicturesV1 } from '@/api/picture'
import { message } from 'ant-design-vue'
import ryRequest from '@/services'

const useHomeHooks = (containerRef: Ref<HTMLDivElement | null>, sentinelRef: Ref<HTMLDivElement | null>) => {
    const router = useRouter()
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
    const loading = ref(false)
    const noMore = ref(false)
    let requestId = 0
    let observer: IntersectionObserver | null = null
    let lastSentinelEl: HTMLDivElement | null = null

    const fetchData = async (current = '1') => {
        const id = ++requestId
        loading.value = true
        const criteria = { ...searchParams, current }
        const options = { cancelGroup: 'homeFeed' }
        try {
            const filtered = criteria.category || criteria.tags?.length || criteria.searchText
            const res = filtered
                ? await pictureControllerGetPictureByPageVoV1(criteria, options)
                : await pictureControllerRecommendPicturesV1(
                      { current, pageSize: criteria.pageSize, scene: 'home' },
                      options
                  )
            if (id !== requestId) return
            dataList.value = current === '1' ? res.data.list : [...dataList.value, ...res.data.list]
            searchParams.current = current
            total.value = res.data.total
            noMore.value = !res.data.list.length || dataList.value.length >= res.data.total
        } catch (error) {
            if (id === requestId && !ryRequest.isCancel(error)) message.error('获取图片失败')
        } finally {
            if (id === requestId) loading.value = false
        }
    }

    const initializeHomeFeed = () => {
        resetAndFetch()
        return fetchData()
    }

    const resetAndFetch = () => {
        searchParams.current = '1'
        noMore.value = false
        hasUserScrolled.value = false
        backToTopVisible.value = containerRef.value ? containerRef.value.scrollTop >= getBackToTopThreshold() : false
    }

    const changeTabs = (key: string) => {
        searchParams.category = key === 'all' ? undefined : key
    }

    const changeTags = (tags: string[]) => {
        searchParams.tags = tags
    }

    const clickPicture = (id: string) => {
        void router.push(`/picture/${id}`)
    }

    const handleSearchPicture = (value: string) => {
        searchParams.searchText = value.trim() || undefined
        void initializeHomeFeed()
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
        if (loading.value || noMore.value) return
        const newPage = (parseInt(searchParams.current as string, 10) + 1).toString()
        fetchData(newPage)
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
        if (!sentinelRef.value || !containerRef.value) return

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

    watch([() => searchParams.category, () => searchParams.tags], () => {
        void initializeHomeFeed()
    })

    // 数据变化后重新挂载 observer（sentinel 可能因 v-if 重新渲染）
    watch(dataList, async () => {
        await nextTick()
        setupObserver()
    })

    onBeforeUnmount(() => {
        containerRef.value?.removeEventListener('scroll', handleContainerScroll)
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
        changeTabs,
        changeTags,
        clickPicture,
        initializeHomeFeed,
        fetchData,
        handleSearchPicture,
        scrollToTop
    }
}
export default useHomeHooks
