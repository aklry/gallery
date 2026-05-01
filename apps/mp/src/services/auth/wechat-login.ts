import {
    editUser as defaultEditUser,
    loginByWechat as defaultLoginByWechat,
    uploadUserAvatar as defaultUploadUserAvatar
} from '@/api/user'
import type { EditUserParams, UploadAvatarResult, UserInfo, WechatLoginParams } from '@/api/types'

interface WechatLoginResult {
    code?: string
    errMsg?: string
}

export interface WechatLoginUniApi {
    login(options: {
        provider: 'weixin'
        success: (result: WechatLoginResult) => void
        fail: (error: unknown) => void
    }): void
}

export interface LoginWithWechatOptions {
    uniApi?: WechatLoginUniApi
    loginByWechat?: (params: WechatLoginParams) => Promise<UserInfo>
    uploadUserAvatar?: (filePath: string) => Promise<UploadAvatarResult>
    editUser?: (params: EditUserParams) => Promise<boolean>
    profile?: WechatLoginProfile
}

export interface WechatLoginProfile {
    userName?: string
    userAvatar?: string
    avatarFilePath?: string
}

function getWechatLoginErrorMessage(error: unknown) {
    if (error instanceof Error && error.message) return error.message

    if (error && typeof error === 'object' && 'errMsg' in error) {
        const message = String((error as { errMsg?: unknown }).errMsg || '')
        if (message) return message
    }

    return '微信登录失败'
}

function normalizeOptionalText(value?: string) {
    const trimmed = value?.trim()
    return trimmed || undefined
}

function normalizeProfile(profile?: WechatLoginProfile) {
    return {
        userName: normalizeOptionalText(profile?.userName),
        userAvatar: normalizeOptionalText(profile?.userAvatar),
        avatarFilePath: normalizeOptionalText(profile?.avatarFilePath)
    }
}

function buildLoginParams(code: string, profile: ReturnType<typeof normalizeProfile>) {
    return {
        code,
        ...(profile.userName ? { userName: profile.userName } : {}),
        ...(profile.userAvatar && !profile.avatarFilePath ? { userAvatar: profile.userAvatar } : {})
    }
}

export function requestWechatLoginCode(uniApi: WechatLoginUniApi = uni as unknown as WechatLoginUniApi) {
    return new Promise<string>((resolve, reject) => {
        uniApi.login({
            provider: 'weixin',
            success: result => {
                if (result.code) {
                    resolve(result.code)
                    return
                }

                reject(new Error('微信登录未返回授权 code'))
            },
            fail: error => {
                reject(new Error(getWechatLoginErrorMessage(error)))
            }
        })
    })
}

export async function loginWithWechat(options: LoginWithWechatOptions = {}) {
    const code = await requestWechatLoginCode(options.uniApi)
    const loginByWechat = options.loginByWechat || defaultLoginByWechat
    const profile = normalizeProfile(options.profile)
    const user = await loginByWechat(buildLoginParams(code, profile))

    if (!profile.avatarFilePath) {
        return user
    }

    const uploadUserAvatar = options.uploadUserAvatar || defaultUploadUserAvatar
    const editUser = options.editUser || defaultEditUser
    const avatar = await uploadUserAvatar(profile.avatarFilePath)
    const updateParams = {
        id: user.id,
        ...(profile.userName ? { userName: profile.userName } : {}),
        userAvatar: avatar.url
    }

    await editUser(updateParams)

    return {
        ...user,
        ...(profile.userName ? { userName: profile.userName } : {}),
        userAvatar: avatar.url
    }
}
