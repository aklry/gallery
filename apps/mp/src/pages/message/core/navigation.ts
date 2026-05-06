export interface SupportedMessageNavigation {
    supported: true
    url: string
}

export interface UnsupportedMessageNavigation {
    supported: false
    message: string
}

export type MessageNavigationResult = SupportedMessageNavigation | UnsupportedMessageNavigation

export function resolveMessageNavigation(actionUrl?: string): MessageNavigationResult {
    const match = actionUrl?.match(/^\/picture\/([^/?#]+)$/)

    if (!match) {
        return {
            supported: false,
            message: '暂不支持打开该消息'
        }
    }

    return {
        supported: true,
        url: `/pages/picture/detail?id=${decodeURIComponent(match[1])}`
    }
}
