import type { PageResult } from '@/api/types'
import type { PointRecord } from '@/api/point'

export const POINT_RECORD_PAGE_SIZE = 10
export const POINT_DETAIL_PAGE_PATH = '/pages/user/point-detail/index'

export type PointAmountKind = 'income' | 'expense'

export interface PointRecordState {
    list: PointRecord[]
    current: number
    pageSize: number
    total: number
    loading: boolean
    initialized: boolean
    error: string
}

export function createPointRecordState(): PointRecordState {
    return {
        list: [],
        current: 1,
        pageSize: POINT_RECORD_PAGE_SIZE,
        total: 0,
        loading: false,
        initialized: false,
        error: ''
    }
}

export function normalizePointRecordPage(result: PageResult<PointRecord>) {
    return {
        list: Array.isArray(result.list) ? result.list : [],
        total: Number(result.total || 0)
    }
}

export function getPointAmountKind(amount: number): PointAmountKind {
    return Number(amount || 0) < 0 ? 'expense' : 'income'
}

export function formatPointAmount(amount: number) {
    const normalizedAmount = Number(amount || 0)
    return normalizedAmount < 0 ? `${normalizedAmount}` : `+${normalizedAmount}`
}

export function formatPointRecordTime(createTime: string) {
    if (!createTime) return ''

    const date = new Date(createTime)
    if (Number.isNaN(date.getTime())) return createTime

    const year = date.getFullYear()
    const month = `${date.getMonth() + 1}`.padStart(2, '0')
    const day = `${date.getDate()}`.padStart(2, '0')
    const hour = `${date.getHours()}`.padStart(2, '0')
    const minute = `${date.getMinutes()}`.padStart(2, '0')
    return `${year}-${month}-${day} ${hour}:${minute}`
}

export function getPointRecordTypeText(type?: string) {
    const copyMap: Record<string, string> = {
        REGISTER_BONUS: '注册奖励',
        DAILY_SIGN_IN: '每日签到',
        AI_DEDUCTION: 'AI 功能'
    }

    return type ? copyMap[type] || type : '积分变动'
}

export function hasPointRecordMore(state: PointRecordState) {
    return state.list.length < state.total
}

export function getPointRecordFooterText(state: PointRecordState) {
    if (state.loading && state.list.length > 0) return '正在加载...'
    if (state.error && state.initialized) return '加载失败，点击重试'
    if (hasPointRecordMore(state)) return '加载更多'
    return '已经到底了'
}
