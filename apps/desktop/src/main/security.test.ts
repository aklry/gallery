import { describe, expect, it } from 'vitest'
import { isAllowedDownloadUrl, isAllowedNavigation, parseAllowedHosts } from './security'

describe('desktop URL guards', () => {
    const appOrigin = 'https://yingketuku.cn'

    it('only allows navigation inside the gallery origin', () => {
        expect(isAllowedNavigation('https://yingketuku.cn/picture/1', appOrigin)).toBe(true)
        expect(isAllowedNavigation('https://evil.example/phishing', appOrigin)).toBe(false)
        expect(isAllowedNavigation('file:///C:/Windows/System32', appOrigin)).toBe(false)
    })

    it('only allows configured HTTPS download hosts', () => {
        const hosts = new Set(['aklry.oss-cn-guangzhou.aliyuncs.com'])
        expect(isAllowedDownloadUrl('https://aklry.oss-cn-guangzhou.aliyuncs.com/a.png', hosts)).toBe(true)
        expect(isAllowedDownloadUrl('http://aklry.oss-cn-guangzhou.aliyuncs.com/a.png', hosts)).toBe(false)
        expect(isAllowedDownloadUrl('https://127.0.0.1/private', hosts)).toBe(false)
    })

    it('normalizes configured download hosts and drops invalid values', () => {
        expect([...parseAllowedHosts(' CDN.EXAMPLE.COM, 127.0.0.1, *.example.com, ')]).toEqual(['cdn.example.com'])
    })
})
