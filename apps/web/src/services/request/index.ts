import axios from 'axios'
import type { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import type { RYRequestConfig } from './type'

class RYRequest {
    instance: AxiosInstance
    private pendingMap: Map<string, { controller: AbortController; cancelOnRouteChange: boolean; cancelGroup?: string }>

    constructor(config: RYRequestConfig) {
        this.pendingMap = new Map()
        // request实例 => axios实例
        this.instance = axios.create(config)

        // 每个instance实例都要有拦截器
        this.instance.interceptors.request.use(
            config => {
                return config
            },
            error => {
                return Promise.reject(error)
            }
        )
        this.instance.interceptors.response.use(
            res => res,
            error => Promise.reject(error)
        )
        // 针对特定的ryRequest实例添加拦截器
        this.instance.interceptors.request.use(
            config.interceptors?.requestSuccess as (
                value: InternalAxiosRequestConfig<any>
            ) => InternalAxiosRequestConfig<any>,
            config.interceptors?.requestFail as ((error: any) => any) | null | undefined
        )
        this.instance.interceptors.response.use(
            config.interceptors?.responseSuccess as
                | ((value: AxiosResponse<any>) => AxiosResponse<any>)
                | null
                | undefined,
            config.interceptors?.responseFail as ((error: any) => any) | null | undefined
        )
    }

    private getRequestKey(config: RYRequestConfig<any>, url: string): string {
        const method = config.method || 'get'
        let serializedData = ''
        if (config.data) {
            if (config.data instanceof FormData) {
                serializedData = '[FormData]'
            } else {
                try {
                    serializedData = JSON.stringify(config.data)
                } catch (e) {
                    serializedData = '[ComplexData]'
                }
            }
        }
        return [method.toLowerCase(), url, JSON.stringify(config.params || {}), serializedData].join('&')
    }

    /**
     * 取消特定请求
     */
    cancelByKey(key: string, reason?: string) {
        const pending = this.pendingMap.get(key)
        if (pending) {
            pending.controller.abort(reason)
            this.pendingMap.delete(key)
        }
    }

    /**
     * 取消所有挂起的请求
     */
    cancelAll(reason?: string) {
        this.pendingMap.forEach(pending => {
            pending.controller.abort(reason)
        })
        this.pendingMap.clear()
    }

    /**
     * 取消所有配置了在路由切换时需要取消的请求
     */
    cancelOnRouteChange(reason?: string) {
        const keysToRemove: string[] = []
        this.pendingMap.forEach((pending, key) => {
            if (pending.cancelOnRouteChange) {
                pending.controller.abort(reason || 'Route change request cancelled')
                keysToRemove.push(key)
            }
        })
        keysToRemove.forEach(key => this.pendingMap.delete(key))
    }

    /**
     * 取消属于特定分组的请求
     */
    cancelByGroup(group: string, reason?: string) {
        const keysToRemove: string[] = []
        this.pendingMap.forEach((pending, key) => {
            if (pending.cancelGroup === group) {
                pending.controller.abort(reason || `Request in group ${group} cancelled`)
                keysToRemove.push(key)
            }
        })
        keysToRemove.forEach(key => this.pendingMap.delete(key))
    }

    /**
     * 判断是否是取消请求导致的错误
     */
    isCancel(error: any): boolean {
        return axios.isCancel(error)
    }

    // 封装网络请求的方法
    request<T = any>(url: string, config: RYRequestConfig<T>) {
        if (config.interceptors?.requestSuccess) {
            // 单次请求的成功请求处理
            config = config.interceptors.requestSuccess(config)
        }

        const requestKey = this.getRequestKey(config, url)

        // 检查并取消同组的其它挂起请求
        if (config.cancelGroup) {
            this.cancelByGroup(config.cancelGroup, 'New request in same group started')
        }

        // 检查并取消重复请求
        if (config.cancelDuplicate) {
            this.cancelByKey(requestKey, 'Duplicate request cancelled')
        }

        const controller = new AbortController()
        const cancelOnRouteChange = config.cancelOnRouteChange !== false

        this.pendingMap.set(requestKey, {
            controller,
            cancelOnRouteChange,
            cancelGroup: config.cancelGroup
        })

        if (!config.signal) {
            config.signal = controller.signal
        }

        return new Promise<T>((resolve, reject) => {
            this.instance
                .request<any, T>({ ...config, url })
                .then(res => {
                    // 单次响应成功的拦截器
                    if (config.interceptors?.responseSuccess) {
                        res = config.interceptors.responseSuccess(res)
                    }
                    resolve(res)
                })
                .catch(err => reject(err))
                .finally(() => {
                    const pending = this.pendingMap.get(requestKey)
                    if (pending && pending.controller === controller) {
                        this.pendingMap.delete(requestKey)
                    }
                })
        })
    }

    get<T = any>(url: string, config: RYRequestConfig<T>) {
        return this.request(url, { ...config, method: 'GET' })
    }

    post<T = any>(url: string, config: RYRequestConfig<T>) {
        return this.request(url, { ...config, method: 'POST' })
    }

    patch<T = any>(url: string, config: RYRequestConfig<T>) {
        return this.request(url, { ...config, method: 'PATCH' })
    }

    delete<T = any>(url: string, config: RYRequestConfig<T>) {
        return this.request(url, { ...config, method: 'DELETE' })
    }
}

export default RYRequest
