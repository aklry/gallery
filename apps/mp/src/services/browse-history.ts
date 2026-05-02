import type { PictureDetail, PictureItem } from '@/api/types'

export const BROWSE_HISTORY_STORAGE_KEY = 'cloud-gallery:browse-history'
export const BROWSE_HISTORY_MAX_SIZE = 50

export interface BrowseHistoryItem extends PictureItem {
    name?: string
    viewedAt: string
}

function normalizeTags(tags?: string[]) {
    return Array.isArray(tags) ? tags : []
}

function normalizeText(value?: string) {
    return value || ''
}

function normalizeNumber(value?: number) {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function createBrowseHistoryItem(picture: PictureDetail | null, viewedAt = new Date().toISOString()) {
    if (!picture?.id || !picture.url) return null

    return {
        id: picture.id,
        url: picture.url,
        thumbnailUrl: picture.thumbnailUrl,
        name: picture.name,
        introduction: normalizeText(picture.introduction || picture.name),
        category: normalizeText(picture.category),
        tags: normalizeTags(picture.tags),
        format: normalizeText(picture.picFormat || picture.format),
        color: normalizeText(picture.picColor || picture.color),
        fileSize: picture.picSize ?? picture.fileSize ?? 0,
        width: normalizeNumber(picture.picWidth ?? picture.width),
        height: normalizeNumber(picture.picHeight ?? picture.height),
        filename: normalizeText(picture.filename || picture.name),
        picScale: normalizeNumber(picture.picScale),
        collectionNumber: picture.collectionNumber,
        downloadNumber: picture.downloadNumber,
        viewNumber: picture.viewNumber,
        likeNumber: picture.likeNumber,
        viewedAt
    } satisfies BrowseHistoryItem
}

export function upsertBrowseHistoryItem(
    history: BrowseHistoryItem[],
    item: BrowseHistoryItem,
    maxSize = BROWSE_HISTORY_MAX_SIZE
) {
    return [item, ...history.filter(historyItem => historyItem.id !== item.id)].slice(0, maxSize)
}

function normalizeBrowseHistory(value: unknown) {
    if (!Array.isArray(value)) return []

    return value.filter((item): item is BrowseHistoryItem => {
        return Boolean(item && typeof item === 'object' && 'id' in item && 'url' in item && 'viewedAt' in item)
    })
}

export function readBrowseHistory() {
    try {
        return normalizeBrowseHistory(uni.getStorageSync(BROWSE_HISTORY_STORAGE_KEY))
    } catch {
        return []
    }
}

function writeBrowseHistory(history: BrowseHistoryItem[]) {
    uni.setStorageSync(BROWSE_HISTORY_STORAGE_KEY, history)
}

export function saveBrowseHistoryItem(picture: PictureDetail | null) {
    const item = createBrowseHistoryItem(picture)
    if (!item) return false

    try {
        writeBrowseHistory(upsertBrowseHistoryItem(readBrowseHistory(), item))
        return true
    } catch {
        return false
    }
}

export function removeBrowseHistoryItem(pictureId: string) {
    try {
        const nextHistory = readBrowseHistory().filter(item => item.id !== pictureId)
        writeBrowseHistory(nextHistory)
        return true
    } catch {
        return false
    }
}
