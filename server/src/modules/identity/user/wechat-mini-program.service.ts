import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { BusinessStatus } from '@core/config'
import { BusinessException } from '@shared/custom-exception'

interface WechatCode2SessionResponse {
    openid?: string
    unionid?: string
    session_key?: string
    errcode?: number
    errmsg?: string
}

export interface WechatSessionIdentity {
    openid: string
    unionid?: string
}

@Injectable()
export class WechatMiniProgramService {
    constructor(private readonly configService: ConfigService) {}

    async code2Session(code: string): Promise<WechatSessionIdentity> {
        const appId = this.configService.get<string>('WECHAT_MINI_APP_ID')
        const appSecret = this.configService.get<string>('WECHAT_MINI_APP_SECRET')

        if (!appId || !appSecret) {
            throw new BusinessException('WeChat mini program config missing', BusinessStatus.SYSTEM_ERROR.code)
        }

        const url = new URL('https://api.weixin.qq.com/sns/jscode2session')
        url.searchParams.set('appid', appId)
        url.searchParams.set('secret', appSecret)
        url.searchParams.set('js_code', code)
        url.searchParams.set('grant_type', 'authorization_code')

        let data: WechatCode2SessionResponse
        try {
            const response = await fetch(url)
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`)
            }
            data = (await response.json()) as WechatCode2SessionResponse
        } catch (error) {
            throw new BusinessException('WeChat login request failed', BusinessStatus.SYSTEM_ERROR.code)
        }

        if (data.errcode) {
            throw new BusinessException(data.errmsg || 'WeChat login failed', BusinessStatus.PARAMS_ERROR.code)
        }

        if (!data.openid) {
            throw new BusinessException('WeChat login did not return openid', BusinessStatus.SYSTEM_ERROR.code)
        }

        return {
            openid: data.openid,
            unionid: data.unionid
        }
    }
}
