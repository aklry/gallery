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
    const space = actionUrl?.match(/^\/space\/([a-zA-Z0-9_-]+)$/)
    if (space) return { supported: true, url: '/pages/space/detail?id=' + space[1] }

    const match = actionUrl?.match(/^\/picture\/([a-zA-Z0-9_-]+)(?:\?commentId=([a-zA-Z0-9_-]+))?$/)

    if (!match) {
        return {
            supported: false,
            message: '暂不支持打开该消息'
        }
    }

    return {
        supported: true,
        url: `/pages/picture/detail/index?id=${match[1]}${match[2] ? '&commentId=' + match[2] : ''}`
    }
}
