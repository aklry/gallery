import { describe, expect, it } from 'vitest'
import { resolveGalleryUrl } from './runtime-url'

describe('resolveGalleryUrl', () => {
    it('prefers the configured gallery URL over the Electron renderer fallback', () => {
        expect(resolveGalleryUrl('https://www.yingketuku.cn', 'http://localhost:5173')).toBe('https://www.yingketuku.cn')
    })

    it('uses the Electron renderer URL only when no gallery URL is configured', () => {
        expect(resolveGalleryUrl(undefined, 'http://localhost:5173')).toBe('http://localhost:5173')
    })
})
