import md5 from 'md5'
import { buildCurrentLocationRedirect, buildLoginRedirectPath, shouldTriggerUnauthorizedRedirect } from '@/router/auth'
import { showAppMessage } from '@/utils/app-message'
import { URL, TIME_OUT } from './config'
import RYRequest from './request'

const handleUnauthorizedResponse = (responseURL = '') => {
    const currentPathname = window.location.pathname

    if (shouldTriggerUnauthorizedRedirect(responseURL, currentPathname)) {
        showAppMessage('error', '请先登录')
        const redirect = buildCurrentLocationRedirect(window.location)
        window.location.replace(buildLoginRedirectPath(redirect))
    }
}

const ryRequest = new RYRequest({
    baseURL: URL,
    timeout: TIME_OUT,
    withCredentials: true,
    interceptors: {
        responseSuccess(res) {
            if (res.data.code === 40100) {
                handleUnauthorizedResponse(res.request?.responseURL ?? '')
            }
            return res.data
        },
        responseFail(error) {
            const axiosError = error as {
                response?: {
                    status?: number
                    data?: { code?: number }
                    request?: { responseURL?: string }
                }
            }

            if (axiosError?.response?.status === 401 && axiosError.response.data?.code === 40100) {
                handleUnauthorizedResponse(axiosError.response.request?.responseURL ?? '')
            }
            return Promise.reject(error)
        },
        requestSuccess(config) {
            const signKey = 'aklry'
            const st = Date.now()
            if (config.headers) {
                config.headers['s-t'] = st
                config.headers['s-sign'] = md5(`${signKey}-${st}`)
            }
            return config
        }
    }
})

export default ryRequest
