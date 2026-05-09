export type AppTabBarTheme = 'light' | 'dark'

export type AppTabBarOpenType = 'navigate' | 'redirect' | 'reLaunch' | 'switchTab' | 'navigateBack'

export interface AppTabBarItem {
    pagePath: string
    iconPath?: string
    selectedIconPath?: string
    text?: string
    openType?: AppTabBarOpenType
}

export interface AppTabBarConfig {
    color: string
    selectedColor: string
    borderStyle: 'black' | 'white'
    backgroundColor: string
    list: AppTabBarItem[]
}

const baseList: AppTabBarItem[] = [
    {
        pagePath: '/pages/index/index',
        iconPath: '/static/home.png',
        selectedIconPath: '/static/home_active.png',
        text: '首页',
        openType: 'switchTab'
    },
    {
        pagePath: '/pages/picture/create/index',
        openType: 'navigate'
    },
    {
        pagePath: '/pages/user/index',
        iconPath: '/static/my.png',
        selectedIconPath: '/static/my_active.png',
        text: '我的',
        openType: 'switchTab'
    }
]

const themeConfig: Record<AppTabBarTheme, Omit<AppTabBarConfig, 'list'>> = {
    light: {
        color: '#687386',
        selectedColor: '#10b981',
        backgroundColor: '#ffffff',
        borderStyle: 'black'
    },
    dark: {
        color: '#94a3b8',
        selectedColor: '#34d399',
        backgroundColor: '#121722',
        borderStyle: 'black'
    }
}

export function normalizeAppTabBarTheme(theme?: string): AppTabBarTheme {
    return theme === 'dark' ? 'dark' : 'light'
}

export function createAppTabBarConfig(theme: AppTabBarTheme): AppTabBarConfig {
    return {
        ...themeConfig[theme],
        list: baseList.map(item => ({ ...item }))
    }
}
