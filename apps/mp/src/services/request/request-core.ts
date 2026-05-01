export type RequestHeaderValue = string | number | string[] | undefined
export type RequestHeaders = Record<string, RequestHeaderValue>
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export const REQUEST_SUCCESS_CODE = 1
export const REQUEST_NOT_LOGIN_CODE = 40100

export interface ApiResponse<T = unknown> {
    code: number
    message: string
    data: T
    timestamp?: string
    path?: string
}

export interface NormalizedRequestError {
    message: string
    original?: unknown
}

const ABSOLUTE_URL_RE = /^https?:\/\//i

export function buildApiUrl(baseUrl: string, url: string) {
    if (ABSOLUTE_URL_RE.test(url)) {
        return url
    }
    return `${baseUrl.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`
}

export function extractSetCookie(headers?: RequestHeaders) {
    if (!headers) return ''

    const setCookieEntry = Object.entries(headers).find(([key]) => key.toLowerCase() === 'set-cookie')
    const value = setCookieEntry?.[1]
    if (!value) return ''

    const cookieValues = Array.isArray(value) ? value : [String(value)]
    return cookieValues
        .map(cookie => cookie.split(';')[0]?.trim())
        .filter(Boolean)
        .join('; ')
}

export function isApiSuccess<T>(data: unknown): data is ApiResponse<T> {
    return Boolean(data && typeof data === 'object' && (data as ApiResponse).code === REQUEST_SUCCESS_CODE)
}

export function isNotLoginResponse(data: unknown) {
    return Boolean(data && typeof data === 'object' && (data as ApiResponse).code === REQUEST_NOT_LOGIN_CODE)
}

export function resolveContentType(method?: HttpMethod) {
    if (!method || method === 'GET') return undefined
    return 'application/json'
}

export function normalizeRequestError(error: unknown): NormalizedRequestError {
    if (error instanceof Error) {
        return {
            message: error.message,
            original: error
        }
    }

    if (error && typeof error === 'object' && 'errMsg' in error) {
        return {
            message: String((error as { errMsg: unknown }).errMsg),
            original: error
        }
    }

    return {
        message: typeof error === 'string' ? error : '网络请求失败',
        original: error
    }
}
