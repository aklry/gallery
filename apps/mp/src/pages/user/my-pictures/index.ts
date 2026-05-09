import type { PageRequest, PageResult, PictureItem } from '@/api/types'

export const MY_PICTURES_PAGE_PATH = '/pages/user/my-pictures/index'
export const MY_PICTURES_PAGE_SIZE = 8

export interface MyPicturesState {
    list: PictureItem[]
    current: number
    pageSize: number
    total: number
    loading: boolean
    initialized: boolean
    error: string
}

export interface ReviewStatusCopy {
    text: string
    className: string
}

export function createMyPicturesState(): MyPicturesState {
    return {
        list: [],
        current: 1,
        pageSize: MY_PICTURES_PAGE_SIZE,
        total: 0,
        loading: false,
        initialized: false,
        error: ''
    }
}

export function createMyPictureQuery(state: MyPicturesState): PageRequest {
    return {
        current: String(state.current),
        pageSize: String(state.pageSize)
    }
}

export function normalizeMyPicturePage(result: PageResult<PictureItem>) {
    return {
        list: Array.isArray(result.list) ? result.list : [],
        total: Number(result.total || 0)
    }
}

export function hasMyPictureMore(state: MyPicturesState) {
    return state.list.length < state.total
}

export function getMyPictureFooterText(state: MyPicturesState) {
    if (state.loading && state.list.length > 0) return '正在加载...'
    if (state.error && state.initialized) return '加载失败，点击重试'
    if (hasMyPictureMore(state)) return '加载更多'
    return '已经到底了'
}

export function getReviewStatusCopy(status?: number): ReviewStatusCopy {
    if (status === 0) return { text: '审核中', className: 'status--reviewing' }
    if (status === 1) return { text: '已通过', className: 'status--pass' }
    if (status === 2) return { text: '未通过', className: 'status--reject' }
    return { text: '未知状态', className: 'status--unknown' }
}
