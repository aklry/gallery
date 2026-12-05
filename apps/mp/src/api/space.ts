import { http, uploadFile } from '@/services/request'
import type { PageResult, UploadPictureResult } from './types'

export interface Space {
    id: string
    userId: string
    spaceName: string
    spaceType: number
    totalCount: number | string
    coverUrl?: string | null
}

export interface SpaceDetail extends Space {
    permissions: string[]
    canManageCover?: boolean
}

interface Invite {
    id: string
    code: string
    expireTime: string
}

export function listOwnedSpaces(userId: string) {
    return http.post<PageResult<Space>>('/api/v1/space/list', { userId, current: '1', pageSize: '20' })
}

export function listMemberships() {
    return http.post<{ space: Space }[]>('/api/v1/space-user/list/my')
}

export function createSpace(spaceName: string, spaceType: number) {
    return http.post<string>('/api/v1/space/add', { spaceName, spaceType, spaceLevel: 0 })
}

export function getSpace(id: string) {
    return http.get<SpaceDetail>('/api/v1/space/get/vo?spaceId=' + encodeURIComponent(id))
}

export interface CoverResult {
    coverUrl: string | null
}

export function setCoverPicture(spaceId: string, pictureId: string | null) {
    return http.post<CoverResult>(
        '/api/v1/space/' + encodeURIComponent(spaceId) + '/cover',
        { pictureId },
        {
            showErrorToast: false
        }
    )
}

export function uploadSpaceCover(spaceId: string, filePath: string) {
    return uploadFile<CoverResult>('/api/v1/space/' + encodeURIComponent(spaceId) + '/cover/upload', {
        filePath,
        showErrorToast: false
    })
}

export function uploadSpacePhoto(spaceId: string, filePath: string, submissionKey: string) {
    return uploadFile<UploadPictureResult>('/api/v1/picture/upload', {
        filePath,
        formData: { spaceId, submissionKey },
        showErrorToast: false
    })
}

export async function getShareInvite(spaceId: string) {
    const current = await http.get<Invite | null>('/api/v1/space-invite/current?spaceId=' + encodeURIComponent(spaceId))
    return current || http.post<Invite>('/api/v1/space-invite/generate', { spaceId })
}

export function joinSpace(code: string, inviteId: string, spaceId: string) {
    return http.post<{ spaceId: string }>('/api/v1/space-invite/join', { code, inviteId, spaceId })
}

export function spaceDetailUrl(id: string) {
    return '/pages/space/detail?id=' + encodeURIComponent(id)
}
