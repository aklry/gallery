import { http, uploadFile } from '@/services/request'
import type {
    EditPictureParams,
    PageRequest,
    PageResult,
    PictureDetail,
    PictureItem,
    QueryPictureParams,
    RecommendPictureParams,
    TagCategoryResult,
    UploadPictureResult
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

export function listMyPictures(params: PageRequest) {
    return http.post<PageResult<PictureItem>, PageRequest>('/api/v1/picture/my/list/page', params)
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
    return uploadFile<UploadPictureResult>('/api/v1/picture/upload', {
        filePath,
        formData
    })
}

export function editPicture(params: EditPictureParams) {
    return http.post<boolean, EditPictureParams>('/api/v1/picture/edit', params)
}

export async function createPictureByFile(
    filePath: string,
    params: Omit<EditPictureParams, 'id' | 'url' | 'thumbnailUrl'>
) {
    const uploaded = await uploadPicture(filePath)

    await editPicture({
        id: uploaded.id,
        name: params.name,
        introduction: params.introduction,
        category: params.category,
        tags: params.tags,
        url: uploaded.url,
        thumbnailUrl: uploaded.thumbnailUrl
    })

    return uploaded
}

export interface AiGenerateTaskResult {
    request_id: string
    output: {
        task_id: string
        task_status: 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'
        results?: Array<{ url: string; orig_prompt: string; actual_prompt: string }>
        task_metrics?: { TOTAL: number; SUCCEEDED: number; FAILED: number }
        submit_time?: string
        end_time?: string
    }
    usage?: { image_count: number }
}

export function createAiGenerateTask(text: string) {
    return http.post<AiGenerateTaskResult, { text: string }>('/api/v1/picture/ai/generate/image_task', { text })
}

export function getAiGenerateTaskResult(taskId: string) {
    return http.get<AiGenerateTaskResult>(`/api/v1/picture/ai/generate/image/${taskId}`)
}
