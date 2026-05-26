import { MessageType, MessageTypeTextMap } from '@/constants'
import { AppRoutePath } from '@/router/paths'

export type StreamMessagePayload = {
    id: string
    title?: string
    content: string
    messageType?: string
    result?: number
    spaceId?: string
    actionUrl?: string
}

export const parseStreamMessagePayload = (raw: string): StreamMessagePayload | null => {
    try {
        return JSON.parse(raw) as StreamMessagePayload
    } catch {
        return null
    }
}

export const resolveMessageNotificationTitle = (payload: StreamMessagePayload) => {
    const messageType = payload.messageType as MessageType | undefined
    return (messageType && MessageTypeTextMap[messageType]) || payload.title || '新消息'
}

export const resolveMessageTarget = (payload: StreamMessagePayload) => {
    return payload.actionUrl || AppRoutePath.UserMessage
}
