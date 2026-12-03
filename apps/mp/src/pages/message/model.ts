import type { MessageItem, MessageType, PageResult } from '@/api/types'

export const MESSAGE_PAGE_SIZE = 20

export type MessageTabKey = 'unread' | 'history'

export interface MessageTabState {
    list: MessageItem[]
    current: number
    pageSize: number
    total: number
    loading: boolean
    initialized: boolean
    error: string
}

export function createMessageTabState(): MessageTabState {
    return {
        list: [],
        current: 1,
        pageSize: MESSAGE_PAGE_SIZE,
        total: 0,
        loading: false,
        initialized: false,
        error: ''
    }
}

export function normalizeMessagePage(result: PageResult<MessageItem>) {
    return {
        list: Array.isArray(result.list) ? result.list : [],
        total: Number(result.total || 0)
    }
}

export function hasMessageMore(state: MessageTabState) {
    return state.list.length < state.total
}

export function getMessageFooterText(state: MessageTabState) {
    if (state.loading && state.list.length > 0) return '正在加载更多...'
    if (state.error && state.initialized) return '加载失败，点击重试'
    if (hasMessageMore(state)) return '加载更多'
    return '已经到底了'
}

export function getMessageEmptyText(tab: MessageTabKey) {
    if (tab === 'unread') {
        return {
            title: '暂无未读消息',
            description: '收到的评论、回复和系统通知会出现在这里'
        }
    }

    return {
        title: '暂无历史消息',
        description: '已读过的通知会沉淀在这里'
    }
}

export function getMessageTypeLabel(type: MessageType) {
    if (type === 'PICTURE_COMMENT') return '图片评论'
    if (type === 'PICTURE_COMMENT_REPLY') return '作者回复'
    if (type === 'PICTURE_REVIEW') return '图片审核'
    if (type === 'SPACE_JOIN_SUCCESS') return '加入空间'
    if (type === 'SPACE_NEW_MEMBER') return '成员变更'
    return '系统消息'
}

export function formatMessageTime(time?: string) {
    if (!time) return ''

    const date = new Date(time)
    if (Number.isNaN(date.getTime())) {
        return time
    }

    const now = Date.now()
    const diff = now - date.getTime()
    const minute = 60 * 1000
    const hour = 60 * minute
    const day = 24 * hour

    if (diff < hour) {
        const minutes = Math.max(1, Math.floor(diff / minute))
        return `${minutes}分钟前`
    }

    if (diff < day) {
        return `${Math.floor(diff / hour)}小时前`
    }

    if (diff < 7 * day) {
        return `${Math.floor(diff / day)}天前`
    }

    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const dayText = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${dayText}`
}
