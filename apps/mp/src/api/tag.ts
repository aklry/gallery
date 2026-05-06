import { http } from '@/services/request'

export interface AiCreateTagParams {
    picId: string
    picUrl: string
}

export function aiCreateTag(params: AiCreateTagParams) {
    return http.post<string[], AiCreateTagParams>('/api/v1/tag/ai-create', params)
}
