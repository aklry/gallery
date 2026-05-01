import type { ApiResponse } from './request-core'

/**
 * 响应拦截器配置
 */
export interface ResponseInterceptorConfig {
    /** 是否显示错误提示 */
    showErrorToast?: boolean
    /** 是否跳过未登录处理 */
    skipAuthHandler?: boolean
}

/**
 * 状态码处理器类型
 */
export type StatusCodeHandler = (response: ApiResponse, config: ResponseInterceptorConfig) => void

/**
 * 全局状态码处理器映射
 * key: 状态码
 * value: 处理函数
 */
const statusCodeHandlers = new Map<number, StatusCodeHandler>()

/**
 * 注册状态码处理器
 * @param code 状态码
 * @param handler 处理函数
 */
export function registerStatusCodeHandler(code: number, handler: StatusCodeHandler) {
    statusCodeHandlers.set(code, handler)
}

/**
 * 移除状态码处理器
 * @param code 状态码
 */
export function unregisterStatusCodeHandler(code: number) {
    statusCodeHandlers.delete(code)
}

/**
 * 触发状态码处理
 * @param response 响应数据
 * @param config 配置
 * @returns 是否已处理
 */
export function triggerStatusCodeHandler(response: ApiResponse, config: ResponseInterceptorConfig): boolean {
    const handler = statusCodeHandlers.get(response.code)
    if (handler) {
        handler(response, config)
        return true
    }
    return false
}

// ========== 内置状态码处理 ==========

import { AUTH_EXPIRED_EVENT } from '@/constants/api'
import { clearStoredCookie } from './cookie'

/** 未登录状态码 */
export const CODE_NOT_LOGIN = 40100

/** 无权限状态码 */
export const CODE_FORBIDDEN = 40300

/** 服务器错误状态码 */
export const CODE_SERVER_ERROR = 50000

// 注册未登录处理器
registerStatusCodeHandler(CODE_NOT_LOGIN, (response, config) => {
    console.warn('[ResponseInterceptor] 未登录，清除Cookie')
    clearStoredCookie()
    if (!config.skipAuthHandler) {
        uni.$emit(AUTH_EXPIRED_EVENT)
    }
})

// 注册无权限处理器
registerStatusCodeHandler(CODE_FORBIDDEN, (response, config) => {
    if (config.showErrorToast !== false) {
        uni.showToast({
            title: response.message || '暂无权限访问',
            icon: 'none'
        })
    }
})

// 注册服务器错误处理器
registerStatusCodeHandler(CODE_SERVER_ERROR, (response, config) => {
    if (config.showErrorToast !== false) {
        uni.showToast({
            title: response.message || '服务器开小差了~',
            icon: 'none'
        })
    }
})
