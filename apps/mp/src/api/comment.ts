import { http } from '@/services/request'

export interface PictureComment {
    id: string
    pictureId: string
    parentId: string | null
    userId: string
    userName: string
    userAvatar?: string
    content: string
    createTime: string
    replies: PictureComment[]
}

interface CommentPage {
    list: PictureComment[]
    commentCount: number
    current: number
    total: number
    pageSize: number
}

export function listComments(pictureId: string, current: number, commentId?: string) {
    return http.post<CommentPage>(
        '/api/v1/picture-comment/list',
        { pictureId, current, pageSize: 10, commentId },
        { showErrorToast: false }
    )
}

export function createComment(pictureId: string, content: string, submissionKey: string, parentId?: string) {
    return http.post<{ id: string }>('/api/v1/picture-comment/create', { pictureId, content, parentId, submissionKey })
}

export function deleteComment(id: string) {
    return http.post('/api/v1/picture-comment/delete', { id })
}

export function reportComment(id: string) {
    return http.post('/api/v1/picture-comment/report', { id })
}
