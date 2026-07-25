import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/constants/captcha', () => ({ aliyunCaptchaPrefix: 'test-prefix' }))

import { loadAliyunCaptchaSdk, resetAliyunCaptchaSdkLoader } from './aliyunCaptcha'

describe('loadAliyunCaptchaSdk', () => {
    afterEach(() => {
        delete window.initAliyunCaptcha
        delete window.AliyunCaptchaConfig
        document.head.replaceChildren()
        resetAliyunCaptchaSdkLoader()
    })

    it('reuses a single in-flight Aliyun SDK script', async () => {
        const first = loadAliyunCaptchaSdk()
        const second = loadAliyunCaptchaSdk()

        expect(document.querySelectorAll('script[src*="AliyunCaptcha.js"]')).toHaveLength(1)
        ;(document.querySelector('script') as HTMLScriptElement).onerror?.(new Event('error'))

        await expect(Promise.all([first, second])).resolves.toEqual([false, false])
    })

    it('allows a retry after the SDK script fails', async () => {
        const first = loadAliyunCaptchaSdk()
        ;(document.querySelector('script') as HTMLScriptElement).onerror?.(new Event('error'))
        await expect(first).resolves.toBe(false)

        const retry = loadAliyunCaptchaSdk()

        expect(document.querySelectorAll('script[src*="AliyunCaptcha.js"]')).toHaveLength(1)
        ;(document.querySelector('script') as HTMLScriptElement).onerror?.(new Event('error'))
        await expect(retry).resolves.toBe(false)
    })
})
