import MD5 from 'crypto-js/md5'
import { API_BASE_URL } from '@/constants/api'
import { getStoredCookie, setStoredCookie } from './cookie'
import {
    type ApiResponse,
    type HttpMethod,
    type RequestHeaders,
    buildApiUrl,
    extractSetCookie,
    isApiSuccess,
    normalizeRequestError,
    resolveContentType
} from './request-core'
import { triggerStatusCodeHandler, type ResponseInterceptorConfig } from './response-interceptor'

export interface RequestOptions<TData = unknown> {
    method?: HttpMethod
    data?: TData
    header?: RequestHeaders
    baseUrl?: string
    showErrorToast?: boolean
    skipAuthHandler?: boolean
}

export interface UploadOptions<TFormData extends Record<string, unknown> = Record<string, string>> {
    filePath: string
    name?: string
    formData?: TFormData
    header?: RequestHeaders
    baseUrl?: string
    showErrorToast?: boolean
    skipAuthHandler?: boolean
}

export class RequestError<T = unknown> extends Error {
    code?: number
    statusCode?: number
    response?: unknown

    constructor(
        message: string,
        options?: { code?: number; statusCode?: number; response?: ApiResponse<T> | unknown }
    ) {
        super(message)
        this.name = 'RequestError'
        this.code = options?.code
        this.statusCode = options?.statusCode
        this.response = options?.response
    }
}

function showRequestError(message: string, showErrorToast = true) {
    if (!showErrorToast) return
    uni.showToast({
        title: message,
        icon: 'none'
    })
}

function buildHeaders(method: HttpMethod, customHeaders?: RequestHeaders, options?: { jsonContentType?: boolean }) {
    const headers: RequestHeaders = {
        ...(customHeaders || {})
    }
    const contentType = resolveContentType(method)
    if (options?.jsonContentType !== false && contentType && !headers['Content-Type'] && !headers['content-type']) {
        headers['Content-Type'] = contentType
    }
    const cookie = getStoredCookie()
    if (cookie && !headers.Cookie && !headers.cookie) {
        headers.Cookie = cookie
    }
    const signKey = 'aklry'
    const st = Date.now()
    headers['s-t'] = st
    headers['s-sign'] = MD5(`${signKey}-${st}`).toString()
    return headers
}

function persistResponseCookie(headers?: RequestHeaders) {
    const cookie = extractSetCookie(headers)
    if (cookie) {
        setStoredCookie(cookie)
    }
}

function parseUploadResponse<T>(data: string | object | ArrayBuffer) {
    if (typeof data !== 'string') return data as ApiResponse<T>
    try {
        return JSON.parse(data) as ApiResponse<T>
    } catch {
        throw new RequestError('服务器返回数据格式异常', { response: data })
    }
}

export function request<T = unknown, TData = unknown>(url: string, options: RequestOptions<TData> = {}) {
    const method = options.method || 'GET'
    const requestUrl = buildApiUrl(options.baseUrl || API_BASE_URL, url)
    const header = buildHeaders(method, options.header)
    const interceptorConfig: ResponseInterceptorConfig = {
        showErrorToast: options.showErrorToast,
        skipAuthHandler: options.skipAuthHandler
    }

    return new Promise<T>((resolve, reject) => {
        uni.request({
            url: requestUrl,
            method: method as UniApp.RequestOptions['method'],
            data: options.data as UniApp.RequestOptions['data'],
            header,
            success: res => {
                persistResponseCookie(res.header as RequestHeaders)

                if (res.statusCode < 200 || res.statusCode >= 300) {
                    const error = new RequestError(`请求失败：${res.statusCode}`, {
                        statusCode: res.statusCode,
                        response: res.data
                    })
                    showRequestError(error.message, options.showErrorToast)
                    reject(error)
                    return
                }

                if (isApiSuccess<T>(res.data)) {
                    resolve(res.data.data)
                    return
                }

                const response = res.data as ApiResponse<T>

                // 触发全局状态码处理器
                triggerStatusCodeHandler(response, interceptorConfig)

                const error = new RequestError(response?.message || '请求失败', {
                    code: response?.code,
                    statusCode: res.statusCode,
                    response
                })
                showRequestError(error.message, options.showErrorToast)
                reject(error)
            },
            fail: error => {
                const normalized = normalizeRequestError(error)
                showRequestError(normalized.message, options.showErrorToast)
                reject(new RequestError(normalized.message, { response: normalized.original }))
            }
        })
    })
}

export function uploadFile<T = unknown, TFormData extends Record<string, unknown> = Record<string, string>>(
    url: string,
    options: UploadOptions<TFormData>
) {
    const requestUrl = buildApiUrl(options.baseUrl || API_BASE_URL, url)
    const header = buildHeaders('POST', options.header, { jsonContentType: false })
    const interceptorConfig: ResponseInterceptorConfig = {
        showErrorToast: options.showErrorToast,
        skipAuthHandler: options.skipAuthHandler
    }

    return new Promise<T>((resolve, reject) => {
        uni.uploadFile({
            url: requestUrl,
            filePath: options.filePath,
            name: options.name || 'file',
            formData: (options.formData || {}) as Record<string, unknown>,
            header,
            success: res => {
                persistResponseCookie(res.header as RequestHeaders)

                if (res.statusCode < 200 || res.statusCode >= 300) {
                    const error = new RequestError(`上传失败：${res.statusCode}`, {
                        statusCode: res.statusCode,
                        response: res.data
                    })
                    showRequestError(error.message, options.showErrorToast)
                    reject(error)
                    return
                }

                let response: ApiResponse<T>
                try {
                    response = parseUploadResponse<T>(res.data)
                } catch (error) {
                    const normalized = normalizeRequestError(error)
                    showRequestError(normalized.message, options.showErrorToast)
                    reject(error)
                    return
                }

                if (isApiSuccess<T>(response as unknown)) {
                    resolve(response.data)
                    return
                }

                // 触发全局状态码处理器
                triggerStatusCodeHandler(response, interceptorConfig)

                const error = new RequestError(response.message || '上传失败', {
                    code: response.code,
                    statusCode: res.statusCode,
                    response
                })
                showRequestError(error.message, options.showErrorToast)
                reject(error)
            },
            fail: error => {
                const normalized = normalizeRequestError(error)
                showRequestError(normalized.message, options.showErrorToast)
                reject(new RequestError(normalized.message, { response: normalized.original }))
            }
        })
    })
}

export const http = {
    get: <T = unknown>(url: string, options?: Omit<RequestOptions, 'method' | 'data'>) =>
        request<T>(url, { ...options, method: 'GET' }),
    post: <T = unknown, TData = unknown>(
        url: string,
        data?: TData,
        options?: Omit<RequestOptions<TData>, 'method' | 'data'>
    ) => request<T, TData>(url, { ...options, method: 'POST', data }),
    put: <T = unknown, TData = unknown>(
        url: string,
        data?: TData,
        options?: Omit<RequestOptions<TData>, 'method' | 'data'>
    ) => request<T, TData>(url, { ...options, method: 'PUT', data }),
    patch: <T = unknown, TData = unknown>(
        url: string,
        data?: TData,
        options?: Omit<RequestOptions<TData>, 'method' | 'data'>
    ) => request<T, TData>(url, { ...options, method: 'PATCH', data }),
    delete: <T = unknown, TData = unknown>(
        url: string,
        data?: TData,
        options?: Omit<RequestOptions<TData>, 'method' | 'data'>
    ) => request<T, TData>(url, { ...options, method: 'DELETE', data })
}

export * from './cookie'
export * from './request-core'
export * from './response-interceptor'
