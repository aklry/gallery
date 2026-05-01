import { http, uploadFile } from '@/services/request'
import type {
    EditUserParams,
    LoginParams,
    RegisterParams,
    UploadAvatarResult,
    UserInfo,
    WechatLoginParams
} from './types'

export function login(params: LoginParams) {
    return http.post<UserInfo, LoginParams>('/api/v1/user/login', params, {
        skipAuthHandler: true
    })
}

export function loginByWechat(params: WechatLoginParams) {
    return http.post<UserInfo, WechatLoginParams>('/api/v1/user/login/wechat', params, {
        skipAuthHandler: true
    })
}

export function register(params: RegisterParams) {
    return http.post<string, RegisterParams>('/api/v1/user/register', params, {
        skipAuthHandler: true
    })
}

export function getLoginUser() {
    return http.get<UserInfo>('/api/v1/user/get/login', {
        showErrorToast: false,
        skipAuthHandler: true
    })
}

export function logout() {
    return http.post<boolean>('/api/v1/user/logout')
}

export function editUser(params: EditUserParams) {
    return http.post<boolean, EditUserParams>('/api/v1/user/edit', params)
}

export function uploadUserAvatar(filePath: string) {
    return uploadFile<UploadAvatarResult>('/api/v1/user/update/avatar', {
        filePath
    })
}

export function uploadUserAvatarByUrl(url: string) {
    return http.post<UploadAvatarResult, { url: string }>('/api/v1/user/update/avatar/url', {
        url
    })
}

export function uploadUserAvatarFromSource(source: string) {
    const normalizedSource = source.trim()
    if (/^https?:\/\//i.test(normalizedSource)) {
        return uploadUserAvatarByUrl(normalizedSource)
    }

    return uploadUserAvatar(normalizedSource)
}
