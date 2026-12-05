import { request } from '@/services/request'
import type { MessageItem, PageRequest, PageResult } from './types'

export function getUnreadMessages(params: PageRequest) {
    return request<PageResult<MessageItem>, PageRequest>('/api/v1/message/new/message?scope=mini-program', {
        method: 'GET',
        data: params,
        showErrorToast: false,
        skipAuthHandler: true
    })
}

export function getHistoryMessages(params: PageRequest) {
    return request<PageResult<MessageItem>, PageRequest>('/api/v1/message/history/message?scope=mini-program', {
        method: 'GET',
        data: params,
        showErrorToast: false,
        skipAuthHandler: true
    })
}

export function readMessage(id: string) {
    return request<boolean, { id: string }>('/api/v1/message/read/message', {
        method: 'POST',
        data: { id },
        showErrorToast: false,
        skipAuthHandler: true
    })
}

export function readAllMessages() {
    return request<boolean>('/api/v1/message/read/all/message?scope=mini-program', {
        method: 'POST',
        showErrorToast: false,
        skipAuthHandler: true
    })
}
