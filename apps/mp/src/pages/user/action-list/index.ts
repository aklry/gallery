import type { PageResult, PictureItem, QueryPictureParams } from '../../api/types'

export const ACTION_PAGE_SIZE = 6
export const ACTION_LIST_PAGE_PATH = '/pages/user/action-list/index'

export type ActionTabKey = 'likes' | 'collections' | 'views'
export type RemoteActionTabKey = Exclude<ActionTabKey, 'views'>

export function isActionTabKey(value: unknown): value is ActionTabKey {
    return value === 'likes' || value === 'collections' || value === 'views'
}

export function isRemoteActionTabKey(value: ActionTabKey): value is RemoteActionTabKey {
    return value === 'likes' || value === 'collections'
}

export function normalizeActionTabParam(value: unknown): ActionTabKey {
    return isActionTabKey(value) ? value : 'likes'
}

export function buildActionListUrl(tab: ActionTabKey) {
    return `${ACTION_LIST_PAGE_PATH}?type=${tab}`
}

export interface ActionTabState {
    list: PictureItem[]
    current: number
    pageSize: number
    total: number
    loading: boolean
    initialized: boolean
    error: string
}

export interface ActionCopy {
    title: string
    description: string
    emptyTitle: string
    emptyDescription: string
    loadErrorText: string
    removeText: string
    removeSuccessText: string
    removeErrorText: string
}

export function createActionTabState(): ActionTabState {
    return {
        list: [],
        current: 1,
        pageSize: ACTION_PAGE_SIZE,
        total: 0,
        loading: false,
        initialized: false,
        error: ''
    }
}

export function createActionQuery(tab: RemoteActionTabKey, state: ActionTabState): QueryPictureParams {
    return {
        current: String(state.current),
        pageSize: String(state.pageSize),
        sortField: 'createTime',
        sortOrder: 'desc',
        ...(tab === 'likes' ? { queryMyLike: true } : { queryMyCollection: true })
    }
}

export function normalizeActionPage(result: PageResult<PictureItem>) {
    return {
        list: Array.isArray(result.list) ? result.list : [],
        total: Number(result.total || 0)
    }
}

export function hasActionMore(state: ActionTabState) {
    return state.list.length < state.total
}

export function getActionFooterText(state: ActionTabState) {
    if (state.loading && state.list.length > 0) return '正在加载...'
    if (state.error && state.initialized) return '加载失败，点击重试'
    if (hasActionMore(state)) return '加载更多'
    return '已经到底了'
}

export function getActionCopy(tab: ActionTabKey): ActionCopy {
    if (tab === 'likes') {
        return {
            title: '我的点赞',
            description: '按最近点赞时间展示你认可的作品',
            emptyTitle: '还没有点赞过作品',
            emptyDescription: '看到喜欢的图片时，点亮爱心后会出现在这里',
            loadErrorText: '获取点赞列表失败',
            removeText: '取消点赞',
            removeSuccessText: '已取消点赞',
            removeErrorText: '取消点赞失败'
        }
    }

    if (tab === 'collections') {
        return {
            title: '我的收藏',
            description: '按最近收藏时间展示你留存的灵感',
            emptyTitle: '还没有收藏过作品',
            emptyDescription: '收藏想反复查看的图片，它们会集中保存在这里',
            loadErrorText: '获取收藏列表失败',
            removeText: '取消收藏',
            removeSuccessText: '已取消收藏',
            removeErrorText: '取消收藏失败'
        }
    }

    return {
        title: '浏览历史',
        description: '按最近浏览时间展示你的图片足迹',
        emptyTitle: '还没有浏览足迹',
        emptyDescription: '查看图片详情后，作品会保存在这里',
        loadErrorText: '获取浏览历史失败',
        removeText: '移除记录',
        removeSuccessText: '已移除记录',
        removeErrorText: '移除记录失败'
    }
}
