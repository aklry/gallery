type Theme = 'light' | 'dark'
type ThemeChangeCallback = (theme: Theme) => void

const DARK_BG = '#1a1d27'

const navBarColors = {
    light: { frontColor: '#000000', backgroundColor: '#F8F8F8' },
    dark: { frontColor: '#ffffff', backgroundColor: DARK_BG }
}

const tabBarColors = {
    light: { color: '#687386', selectedColor: '#10b981', backgroundColor: '#ffffff', borderStyle: 'white' as const },
    dark: { color: '#6b7280', selectedColor: '#34d399', backgroundColor: DARK_BG, borderStyle: 'black' as const }
}

type UniSystemInfo = {
    theme?: string
}

type UniRuntimeConfig = {
    tabBar?: {
        custom?: boolean
        list?: unknown[]
    }
}

function shouldSyncNativeTabBar() {
    const config = (globalThis as typeof globalThis & { __uniConfig?: UniRuntimeConfig }).__uniConfig
    const tabBar = config?.tabBar

    if (!tabBar || tabBar.custom) {
        return false
    }

    return Array.isArray(tabBar.list) && tabBar.list.length > 0
}

function normalizeTheme(theme?: string): Theme {
    return theme === 'dark' ? 'dark' : 'light'
}

function getSystemTheme(): Theme {
    try {
        const info = uni.getSystemInfoSync() as UniSystemInfo
        return normalizeTheme(info.theme)
    } catch {
        return 'light'
    }
}

function applyThemeColors(theme: Theme) {
    const nav = navBarColors[theme]
    uni.setNavigationBarColor({
        frontColor: nav.frontColor,
        backgroundColor: nav.backgroundColor,
        animation: { duration: 0, timingFunc: 'linear' }
    })

    if (!shouldSyncNativeTabBar()) {
        return
    }

    const tab = tabBarColors[theme]
    uni.setTabBarStyle({
        color: tab.color,
        selectedColor: tab.selectedColor,
        backgroundColor: tab.backgroundColor,
        borderStyle: tab.borderStyle
    })
}

export function initDarkMode() {
    applyThemeColors(getSystemTheme())
}

export function onThemeChange(callback: ThemeChangeCallback) {
    try {
        uni.onThemeChange((res: { theme: string }) => {
            const theme = normalizeTheme(res.theme)
            applyThemeColors(theme)
            callback(theme)
        })
    } catch (error) {
        console.error('Failed to subscribe to theme changes', error)
    }
}
