export const SEARCH_HISTORY_STORAGE_KEY = 'cloud-gallery:search-history'
export const MAX_SEARCH_HISTORY_SIZE = 10

export interface SearchHistoryItem {
    keyword: string
    category: string
    tags: string[]
}

function normalizeText(value?: string) {
    return value?.trim() || ''
}

function normalizeTags(tags?: string[]) {
    return Array.isArray(tags)
        ? [...new Set(tags.map(tag => normalizeText(tag)).filter(Boolean))].sort((left, right) =>
              left.localeCompare(right)
          )
        : []
}

export function normalizeSearchHistoryKeyword(keyword?: string) {
    return normalizeText(keyword)
}

function normalizeSearchHistoryItem(item: Partial<SearchHistoryItem> | null | undefined): SearchHistoryItem | null {
    if (!item || typeof item !== 'object') return null

    const nextItem = {
        keyword: normalizeSearchHistoryKeyword(item.keyword),
        category: normalizeText(item.category),
        tags: normalizeTags(item.tags)
    }

    if (!nextItem.keyword && !nextItem.category && nextItem.tags.length === 0) {
        return null
    }

    return nextItem
}

function getSearchHistoryIdentity(item: SearchHistoryItem) {
    return JSON.stringify({
        keyword: item.keyword,
        category: item.category,
        tags: [...item.tags].sort()
    })
}

export function toSearchHistoryStorageValue(value: unknown) {
    if (!Array.isArray(value)) return []

    return value
        .map(item => normalizeSearchHistoryItem(item as Partial<SearchHistoryItem>))
        .filter((item): item is SearchHistoryItem => Boolean(item))
        .slice(0, MAX_SEARCH_HISTORY_SIZE)
}

export function appendSearchHistoryItem(history: SearchHistoryItem[], nextItem: SearchHistoryItem) {
    const normalizedItem = normalizeSearchHistoryItem(nextItem)
    if (!normalizedItem) {
        return history.slice(0, MAX_SEARCH_HISTORY_SIZE)
    }

    const nextIdentity = getSearchHistoryIdentity(normalizedItem)

    return [normalizedItem, ...history.filter(item => getSearchHistoryIdentity(item) !== nextIdentity)].slice(
        0,
        MAX_SEARCH_HISTORY_SIZE
    )
}

export function readSearchHistory() {
    try {
        return toSearchHistoryStorageValue(uni.getStorageSync(SEARCH_HISTORY_STORAGE_KEY))
    } catch {
        return []
    }
}

function writeSearchHistory(history: SearchHistoryItem[]) {
    uni.setStorageSync(SEARCH_HISTORY_STORAGE_KEY, history)
}

export function saveSearchHistoryItem(item: SearchHistoryItem) {
    try {
        writeSearchHistory(appendSearchHistoryItem(readSearchHistory(), item))
        return true
    } catch {
        return false
    }
}

export function clearSearchHistory() {
    try {
        uni.removeStorageSync(SEARCH_HISTORY_STORAGE_KEY)
        return true
    } catch {
        return false
    }
}
