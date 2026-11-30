import { ref, reactive, watch, onMounted, onBeforeUnmount, nextTick, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import {
    pictureControllerGetPictureByPageVoV1,
    pictureControllerQueryPictureV1,
    pictureControllerRecommendPicturesV1
} from '@/api/picture'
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
    const loading = ref(true)
    const noMore = ref(false)
    let isLoadingMore = false
    let observer: IntersectionObserver | null = null
    let lastSentinelEl: HTMLDivElement | null = null

    const fetchData = async (current = searchParams.current ?? '1') => {
        if (isLoadingMore) return
        isLoadingMore = true
        loading.value = true
        try {
            const replace = current === '1'
            const seen = new Set(replace ? [] : dataList.value.map(picture => picture.id))
            const newPictures: API.ShowPictureModelVo[] = []
            const pageSize = searchParams.pageSize
            let page = Number(current)

            do {
                const { data } = await pictureControllerRecommendPicturesV1(
                    { current: String(page), pageSize, scene: 'home' },
                    { cancelGroup: 'homeFeed' }
                )

                searchParams.current = String(page)
                total.value = data.total
                noMore.value = data.list.length === 0 || page * Number(pageSize) >= data.total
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
            if (ryRequest.isCancel(error)) {
                return
            }
            message.error('获取图片失败')
        } finally {
            loading.value = false
            isLoadingMore = false
        }
    }

    const initializeHomeFeed = async () => {
        resetAndFetch()
        await fetchData('1')
    }

    const fetchDataByClassify = async (category?: string, tags?: string[]) => {
        loading.value = true
        try {
            const res = await pictureControllerGetPictureByPageVoV1(
                {
                    ...searchParams,
                    category,
                    tags
                },
                { cancelGroup: 'homeFeed' }
            )
            dataList.value = res.data.list
            total.value = res.data.total
            noMore.value = dataList.value.length >= res.data.total
        } catch (error) {
            if (ryRequest.isCancel(error)) {
                return
            }
            message.error('获取图片失败')
        } finally {
            loading.value = false
        }
    }

    const resetAndFetch = () => {
        searchParams.current = '1'
        noMore.value = false
        hasUserScrolled.value = false
        backToTopVisible.value = containerRef.value ? containerRef.value.scrollTop >= getBackToTopThreshold() : false
    }

    const changeTabs = (key: string) => {
        resetAndFetch()
        if (key === 'all') {
            searchParams.category = undefined
        } else {
            searchParams.category = key
        }
    }

    const changeTags = (tag: string, checked: boolean) => {
        resetAndFetch()
        if (!checked) {
            searchParams.tags = undefined
        } else {
            searchParams.tags = [tag]
        }
    }

    const clickPicture = (id: string) => {
        void router.push(`/picture/${id}`)
    }

    const queryPictureBySearchText = async (queryPictureDto: Partial<API.QueryPictureDto>) => {
        loading.value = true
        try {
            const res = await pictureControllerQueryPictureV1(queryPictureDto, { cancelGroup: 'homeFeed' })
            dataList.value = res.data.list
            total.value = res.data.total
            noMore.value = dataList.value.length >= res.data.total
        } catch (error) {
            if (ryRequest.isCancel(error)) {
                return
            }
            message.error('获取图片失败')
        } finally {
            loading.value = false
        }
    }

    const handleSearchPicture = (value: string) => {
        searchParams.searchText = value || undefined
        hasUserScrolled.value = false
        if (!value) {
            resetAndFetch()
            void fetchData('1')
            return
        }
        queryPictureBySearchText({ searchText: value })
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
        if (isLoadingMore || noMore.value) return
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
                if (entries[0].isIntersecting && hasUserScrolled.value && !isLoadingMore && !noMore.value) {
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

    watch([() => searchParams.category, () => searchParams.tags], ([category, tags]) => {
        if (category) {
            fetchDataByClassify(category)
            return
        }
        if (tags) {
            fetchDataByClassify(undefined, tags)
            return
        }
        if (category === undefined || tags === undefined) {
            fetchData('1')
        }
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
