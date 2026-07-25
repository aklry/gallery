import { ref } from 'vue'
import { pictureControllerUploadFileV1 } from '@/api/picture'
import { getDesktopBridge, type DesktopSelectedImage } from '@/platform/desktop'

const MAX_SELECTION_COUNT = 100
const MAX_FILE_SIZE = 2 * 1024 * 1024

export type QueueStatus = 'pending' | 'reading' | 'uploading' | 'success' | 'failed'

export type QueueItem = {
    source: DesktopSelectedImage
    status: QueueStatus
    error?: string
}

type UploadResponse = {
    code?: number
    message?: string | null
}

type BatchUploadDependencies = {
    read?: (id: string) => Promise<Uint8Array>
    upload?: (input: { spaceId?: string }, file: File) => Promise<UploadResponse>
    concurrency?: number
}

const isValidDesktopImage = (item: DesktopSelectedImage) =>
    item.size >= 0 && item.size <= MAX_FILE_SIZE && ['image/jpeg', 'image/png', 'image/webp'].includes(item.mimeType)

const readSelectedImage = async (id: string) => {
    const bridge = getDesktopBridge()
    if (!bridge?.isDesktop) throw new Error('桌面文件服务不可用')
    return bridge.readSelectedImage(id)
}

export const createDesktopBatchUpload = (dependencies: BatchUploadDependencies = {}) => {
    const items = ref<QueueItem[]>([])
    const activeCount = ref(0)
    const concurrency = Math.min(2, Math.max(1, dependencies.concurrency ?? 2))
    const read = dependencies.read ?? readSelectedImage
    const upload = dependencies.upload ?? ((input, file) => pictureControllerUploadFileV1(input, file))
    let stopped = false
    let running = false
    let currentSpaceId: string | undefined

    const enqueue = (selected: DesktopSelectedImage[]) => {
        if (selected.length > MAX_SELECTION_COUNT) return 0
        const existingIds = new Set(items.value.map(item => item.source.id))
        const accepted = selected.filter(item => !existingIds.has(item.id) && isValidDesktopImage(item))
        items.value.push(...accepted.map(source => ({ source, status: 'pending' as const })))
        return accepted.length
    }

    const toFile = async (item: DesktopSelectedImage) => {
        const bytes = await read(item.id)
        return new File([bytes], item.name, { type: item.mimeType, lastModified: item.lastModified })
    }

    const uploadOne = async (item: QueueItem, spaceId?: string) => {
        item.status = 'reading'
        item.error = undefined
        let isUploading = false
        try {
            const file = await toFile(item.source)
            item.status = 'uploading'
            activeCount.value += 1
            isUploading = true
            const result = await upload({ spaceId }, file)
            if (result.code !== 1) throw new Error(result.message || '上传失败')
            item.status = 'success'
        } catch (error) {
            item.status = 'failed'
            item.error = error instanceof Error ? error.message : '上传失败'
        } finally {
            if (isUploading) activeCount.value -= 1
        }
    }

    const start = async (spaceId?: string) => {
        if (running) return
        stopped = false
        running = true
        currentSpaceId = spaceId

        const worker = async () => {
            while (!stopped) {
                const item = items.value.find(candidate => candidate.status === 'pending')
                if (!item) return
                await uploadOne(item, currentSpaceId)
            }
        }

        try {
            await Promise.all(Array.from({ length: concurrency }, worker))
        } finally {
            running = false
        }
    }

    const retry = async (item: QueueItem) => {
        if (item.status !== 'failed') return
        item.status = 'pending'
        item.error = undefined
        await start(currentSpaceId)
    }

    const retryAllFailed = async () => {
        const failed = items.value.filter(item => item.status === 'failed')
        if (failed.length === 0) return
        failed.forEach(item => {
            item.status = 'pending'
            item.error = undefined
        })
        await start(currentSpaceId)
    }

    const stop = () => {
        stopped = true
    }

    return { items, activeCount, enqueue, start, retry, retryAllFailed, stop }
}
