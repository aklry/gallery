import { http, uploadFile } from '@/services/request'
import type {
    PageResult,
    PictureDetail,
    PictureItem,
    QueryPictureParams,
    RecommendPictureParams,
    TagCategoryResult
} from './types'

export function recommendPictures(params: RecommendPictureParams) {
    return http.post<PageResult<PictureItem>, RecommendPictureParams>('/api/v1/picture/recommend', params)
}

export function queryPictures(params: Partial<QueryPictureParams>) {
    return http.post<PageResult<PictureItem>, Partial<QueryPictureParams>>('/api/v1/picture/list/page/vo', params)
}

export function listPictures(params: QueryPictureParams) {
    return http.post<PageResult<PictureItem>, QueryPictureParams>('/api/v1/picture/list/page/vo', params)
}

export function searchPictures(params: Partial<QueryPictureParams>) {
    return http.post<PageResult<PictureItem>, Partial<QueryPictureParams>>('/api/v1/picture/query', params)
}

export function getPictureDetail(id: string) {
    return http.get<PictureDetail>(`/api/v1/picture/get/vo/${id}`)
}

export function getPictureTagCategory() {
    return http.get<TagCategoryResult>('/api/v1/picture/tag_category')
}

export function uploadPicture(filePath: string, formData?: { id?: string; spaceId?: string }) {
    return uploadFile('/api/v1/picture/upload', {
        filePath,
        formData
    })
}
