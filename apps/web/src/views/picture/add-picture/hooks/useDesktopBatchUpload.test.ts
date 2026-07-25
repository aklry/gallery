import { describe, expect, it, vi } from 'vitest'
import { createDesktopBatchUpload } from './useDesktopBatchUpload'

const images = [
    { id: 'a', name: 'a.png', size: 1, mimeType: 'image/png' as const, lastModified: 0 },
    { id: 'b', name: 'b.png', size: 1, mimeType: 'image/png' as const, lastModified: 0 },
    { id: 'c', name: 'c.png', size: 1, mimeType: 'image/png' as const, lastModified: 0 }
]

describe('createDesktopBatchUpload', () => {
    it('passes the current space ID with every selected image upload', async () => {
        const upload = vi.fn().mockResolvedValue({ code: 1 })
        const model = createDesktopBatchUpload({
            read: vi.fn().mockResolvedValue(new Uint8Array([1])),
            upload,
            concurrency: 2
        })

        model.enqueue([images[0]])
        await model.start('space-1')

        expect(upload).toHaveBeenCalledWith(expect.objectContaining({ spaceId: 'space-1' }), expect.any(File))
        expect(model.items.value[0]?.status).toBe('success')
    })

    it('never exceeds two concurrent uploads', async () => {
        let active = 0
        let highestActiveCount = 0
        const upload = vi.fn(async () => {
            active += 1
            highestActiveCount = Math.max(highestActiveCount, active)
            await new Promise(resolve => setTimeout(resolve, 5))
            active -= 1
            return { code: 1 }
        })
        const model = createDesktopBatchUpload({
            read: vi.fn().mockResolvedValue(new Uint8Array([1])),
            upload,
            concurrency: 2
        })

        model.enqueue(images)
        await model.start()

        expect(highestActiveCount).toBe(2)
        expect(model.activeCount.value).toBe(0)
    })

    it('retries failed entries without re-uploading successful ones', async () => {
        const upload = vi
            .fn()
            .mockResolvedValueOnce({ code: 0, message: 'rejected' })
            .mockResolvedValueOnce({ code: 1 })
            .mockResolvedValueOnce({ code: 1 })
        const model = createDesktopBatchUpload({
            read: vi.fn().mockResolvedValue(new Uint8Array([1])),
            upload,
            concurrency: 2
        })

        model.enqueue(images.slice(0, 2))
        await model.start()
        await model.retryAllFailed()

        expect(upload).toHaveBeenCalledTimes(3)
        expect(model.items.value.map(item => item.status)).toEqual(['success', 'success'])
    })

    it('keeps an active upload counted when a different file cannot be read', async () => {
        let rejectFirstRead!: (reason?: unknown) => void
        let finishUpload!: () => void
        const firstRead = new Promise<Uint8Array>((_resolve, reject) => {
            rejectFirstRead = reject
        })
        const upload = vi.fn(
            () =>
                new Promise<{ code: number }>(resolve => {
                    finishUpload = () => resolve({ code: 1 })
                })
        )
        const model = createDesktopBatchUpload({
            read: id => (id === 'a' ? firstRead : Promise.resolve(new Uint8Array([1]))),
            upload,
            concurrency: 2
        })

        model.enqueue(images.slice(0, 2))
        const running = model.start()
        await vi.waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
        expect(model.activeCount.value).toBe(1)

        rejectFirstRead(new Error('file unavailable'))
        await vi.waitFor(() => expect(model.items.value[0]?.status).toBe('failed'))
        expect(model.activeCount.value).toBe(1)

        finishUpload()
        await running
    })
})
