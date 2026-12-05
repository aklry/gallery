import { http, uploadFile } from '@/services/request'
import type {
    PageRequest,
    PageResult,
    PictureDetail,
    PictureItem,
    QueryPictureParams,
    RecommendPictureParams,
    RecommendationPage,
    TagCategoryResult,
    UploadPictureResult
} from './types'

export function recommendPictures(params: RecommendPictureParams, showErrorToast = true) {
    return http.post<RecommendationPage, RecommendPictureParams>('/api/v1/picture/recommend', params, {
        showErrorToast
    })
}

export function queryPictures(params: Partial<QueryPictureParams>, showErrorToast = true) {
    return http.post<PageResult<PictureItem>, Partial<QueryPictureParams>>('/api/v1/picture/list/page/vo', params, {
        showErrorToast
    })
}

export function listPictures(params: QueryPictureParams) {
    return http.post<PageResult<PictureItem>, QueryPictureParams>('/api/v1/picture/list/page/vo', params)
}

export function listMyPictures(params: PageRequest) {
    return http.post<PageResult<PictureItem>, PageRequest>('/api/v1/picture/my/list/page', params)
}

export function searchPictures(params: Partial<QueryPictureParams>) {
    return http.post<PageResult<PictureItem>, Partial<QueryPictureParams>>('/api/v1/picture/query', params, {
        showErrorToast: false
    })
}

export function getPictureDetail(id: string) {
    return http.get<PictureDetail>(`/api/v1/picture/get/vo/${id}`)
}

export function getPictureTagCategory(showErrorToast = true) {
    return http.get<TagCategoryResult>('/api/v1/picture/tag_category', { showErrorToast })
}

export interface PictureSubmission {
    submissionKey: string
    name: string
    category: string
    introduction: string
    tags: string
}

export function publishPicture(filePath: string, formData: PictureSubmission) {
    return uploadFile<UploadPictureResult>('/api/v1/picture/publish', {
        filePath,
        formData: { ...formData },
        showErrorToast: false,
        skipAuthHandler: true
    })
}
