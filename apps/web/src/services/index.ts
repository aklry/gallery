import md5 from 'md5'
import { showAppMessage } from '@/utils/app-message'
import { URL, TIME_OUT } from './config'
import RYRequest from './request'

const ryRequest = new RYRequest({
    baseURL: URL,
    timeout: TIME_OUT,
    withCredentials: true,
    interceptors: {
        responseSuccess(res) {
            if (res.data.code === 40100) {
                if (
                    !res.request.responseURL.includes('user/get/login') &&
                    !window.location.pathname.includes('/user/login')
                ) {
                    showAppMessage('error', '请先登录')
                    window.location.replace(`/user/login?redirect=${window.location.pathname}`)
                }
            }
            return res.data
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
