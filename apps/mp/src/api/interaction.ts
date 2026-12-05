import { http } from '@/services/request'
import type { PictureActionParams } from './types'

export function likePicture(params: PictureActionParams) {
    return http.post<string, PictureActionParams>('/api/v1/picture-like/like', params)
}

export function favoritePicture(params: PictureActionParams) {
    return http.post<string, PictureActionParams>('/api/v1/picture-collection/favorite', params)
}

export function recordPictureDownload(pictureId: string) {
    return http.post<boolean, { pictureId: string }>(
        '/api/v1/picture-download/record',
        { pictureId },
        { showErrorToast: false, skipAuthHandler: true }
    )
}

export function recordPictureView(pictureId: string) {
    return http.post<boolean, { pictureId: string }>('/api/v1/picture/view/record', {
        pictureId
    })
}
