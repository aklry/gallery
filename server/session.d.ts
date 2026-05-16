import 'express-session'
import { LoginVoModel } from './src/modules/identity/user/vo/user-login.vo'

declare module 'express-session' {
    interface Session {
        loginCaptcha?: string
        loginCaptchaExpiresAt?: number
        user?: LoginVoModel
    }
}
