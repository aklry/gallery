import type { PictureDetail } from '@/api/types'

export type RecordPictureView = (pictureId: string) => Promise<boolean>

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
