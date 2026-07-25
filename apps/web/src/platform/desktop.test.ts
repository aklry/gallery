import { afterEach, describe, expect, it, vi } from 'vitest'
import { isDesktopRuntime, savePictureInDesktop } from './desktop'

describe('desktop platform bridge', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('reports false when the Electron bridge is unavailable', () => {
        vi.stubGlobal('window', {})

        expect(isDesktopRuntime()).toBe(false)
    })

    it('delegates image saving to the Electron bridge', async () => {
        const saveImage = vi.fn().mockResolvedValue({ saved: true })
        vi.stubGlobal('window', { cloudGalleryDesktop: { isDesktop: true, saveImage } })

        await expect(savePictureInDesktop({ url: 'https://example.com/a.png', filename: 'a.png' })).resolves.toEqual({
            saved: true
        })
        expect(saveImage).toHaveBeenCalledWith({ url: 'https://example.com/a.png', filename: 'a.png' })
    })

    it('preserves a canceled native save result', async () => {
        vi.stubGlobal('window', {
            cloudGalleryDesktop: { isDesktop: true, saveImage: vi.fn().mockResolvedValue({ saved: false }) }
        })

        await expect(savePictureInDesktop({ url: 'https://example.com/a.png', filename: 'a.png' })).resolves.toEqual({
            saved: false
        })
    })
})
