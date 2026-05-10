import type { PictureDetail } from '@/api/types'

export type RecordPictureView = (pictureId: string) => Promise<boolean>

export interface PictureShareMessage {
    title: string
    path: string
    imageUrl?: string
}

const PICTURE_DETAIL_PATH = '/pages/picture/detail/index'

export function buildPictureShareMessage(picture: PictureDetail | null, fallbackPictureId = ''): PictureShareMessage {
    const pictureId = picture?.id || fallbackPictureId
    const title = picture?.name?.trim() || '发现一张好图'
    const imageUrl = picture?.thumbnailUrl || picture?.url

    return {
        title,
        path: `${PICTURE_DETAIL_PATH}${pictureId ? `?id=${encodeURIComponent(pictureId)}` : ''}`,
        ...(imageUrl ? { imageUrl } : {})
    }
}

export async function recordPictureViewForDetail(picture: PictureDetail | null, recordView: RecordPictureView) {
    if (!picture?.id) return false

    try {
        const recorded = await recordView(picture.id)
        if (recorded) {
            picture.viewNumber = (picture.viewNumber ?? 0) + 1
        }
        return recorded
    } catch {
        return false
    }
}
