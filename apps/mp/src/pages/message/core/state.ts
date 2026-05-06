export interface MessageStateItem {
    id: string
}

export function hasUnreadMessages(total: number) {
    return Number(total || 0) > 0
}

export function applyMessageReadSuccess<T extends MessageStateItem>(list: T[], id: string) {
    return list.filter(item => item.id !== id)
}

export function applyReadAllSuccess<T>(list: T[]) {
    return list.slice(0, 0)
}
