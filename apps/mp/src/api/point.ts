import { http } from '@/services/request'
import type { PageResult } from './types'

/** 积分记录 */
export interface PointRecord {
    id: string
    userId: string
    type: string
    amount: number
    description: string
    bizId: string
    createTime: string
}

/** 签到结果 */
export interface SignInResult {
    points: number
    message: string
}

/** 积分余额 */
export interface PointsBalance {
    balance: number
    hasSignedIn: boolean
}

/** 获取积分余额和签到状态 */
export function getPointsBalance() {
    return http.get<PointsBalance>('/api/v1/points/balance')
}

/** 执行签到 */
export function signIn() {
    return http.post<SignInResult>('/api/v1/points/sign-in')
}

/** 查询积分记录 */
export function listPointRecords(current = '1', pageSize = '10') {
    return http.post<PageResult<PointRecord>, { current: string; pageSize: string }>('/api/v1/points/records', {
        current,
        pageSize
    })
}

/** 获取签到日历 */
export function getSignInCalendar(year: string | number, month: string | number) {
    return http.get<string[]>(`/api/v1/points/sign-in/calendar?year=${year}&month=${month}`)
}
