export const COOKIE_STORAGE_KEY = 'cloud-gallery:cookie'

export function getStoredCookie() {
    return uni.getStorageSync(COOKIE_STORAGE_KEY) || ''
}

export function setStoredCookie(cookie: string) {
    if (!cookie) return
    uni.setStorageSync(COOKIE_STORAGE_KEY, cookie)
}

export function clearStoredCookie() {
    uni.removeStorageSync(COOKIE_STORAGE_KEY)
}
