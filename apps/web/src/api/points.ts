// @ts-ignore
/* eslint-disable */
import ryRequest from '../services'

/** 每日签到 POST /api/v1/points/sign-in */
export async function pointsControllerSignInV1(body?: { date?: string }, options?: { [key: string]: any }) {
    return ryRequest.request<API.SignInVo>('/api/v1/points/sign-in', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 获取积分余额 GET /api/v1/points/balance */
export async function pointsControllerGetBalanceV1(options?: { [key: string]: any }) {
    return ryRequest.request<API.PointsBalanceVo>('/api/v1/points/balance', {
        method: 'GET',
        ...(options || {})
    })
}

/** 获取积分记录 POST /api/v1/points/records */
export async function pointsControllerGetRecordsV1(body: API.QueryPointsRecordDto, options?: { [key: string]: any }) {
    return ryRequest.request<API.PointsRecordPageVo>('/api/v1/points/records', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 获取签到日历 GET /api/v1/points/sign-in/calendar */
export async function pointsControllerGetSignInCalendarV1(
    params: {
        year: string
        month: string
    },
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.SignInCalendarVo>('/api/v1/points/sign-in/calendar', {
        method: 'GET',
        params: {
            ...params
        },
        ...(options || {})
    })
}
