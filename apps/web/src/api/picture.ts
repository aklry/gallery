// @ts-ignore
/* eslint-disable */
import ryRequest from '../services'

/** 获取图片 GET /api/v1/picture/${param0} */
export async function pictureControllerGetPictureV1(
    // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
    params: API.PictureControllerGetPictureV1Params,
    options?: { [key: string]: any }
) {
    const { picId: param0, ...queryParams } = params
    return ryRequest.request<any>(`/api/v1/picture/${param0}`, {
        method: 'GET',
        params: { ...queryParams },
        ...(options || {})
    })
}

/** ai编辑图片 POST /api/v1/picture/ai/edit/image */
export async function pictureControllerAiEditPictureV1(body: API.AiEditPictureDto, options?: { [key: string]: any }) {
    return ryRequest.request<API.AiEditPictureVo>('/api/v1/picture/ai/edit/image', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 创建扩图任务 POST /api/v1/picture/ai/expand/create_task */
export async function pictureControllerCreateAiExpandPictureTaskV1(
    body: API.AiExpandPictureDto,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.AiExpandCreatePictureVo>('/api/v1/picture/ai/expand/create_task', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 获取扩图任务 GET /api/v1/picture/ai/expand/get_task */
export async function pictureControllerGetAiExpandPictureTaskV1(
    // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
    params: API.PictureControllerGetAiExpandPictureTaskV1Params,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.AiExpandQueryPictureVo>('/api/v1/picture/ai/expand/get_task', {
        method: 'GET',
        params: {
            ...params
        },
        ...(options || {})
    })
}

/** 获取生成图片的任务 POST /api/v1/picture/ai/generate/image_task */
export async function pictureControllerGetGenerateImageTaskV1(
    body: {
        text?: string
    },
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.AiGenerateImageCreateTaskVo>('/api/v1/picture/ai/generate/image_task', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 生成图片 GET /api/v1/picture/ai/generate/image/${param0} */
/** 鏍规嵁鍙傝€冨浘鑾峰彇鐢熸垚鍥剧墖鐨勪换鍔?POST /api/v1/picture/ai/generate/image_task/reference */
export async function pictureControllerGetGenerateImageTaskByReferenceV1(
    body: {
        prompt?: string
    },
    file?: File,
    options?: { [key: string]: any }
) {
    const formData = new FormData()

    if (file) {
        formData.append('file', file)
    }

    Object.keys(body).forEach(ele => {
        const item = (body as any)[ele]
        if (item !== undefined && item !== null) {
            formData.append(ele, item)
        }
    })

    return ryRequest.request<API.AiGenerateImageCreateTaskVo>('/api/v1/picture/ai/generate/image_task/reference', {
        method: 'POST',
        data: formData,
        ...(options || {})
    })
}

export async function pictureControllerGenerateImageV1(
    // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
    params: API.PictureControllerGenerateImageV1Params,
    options?: { [key: string]: any }
) {
    const { taskId: param0, ...queryParams } = params
    return ryRequest.request<API.AiGenerateImageSuccessVo>(`/api/v1/picture/ai/generate/image/${param0}`, {
        method: 'GET',
        params: { ...queryParams },
        ...(options || {})
    })
}

/** 删除图片(管理员) POST /api/v1/picture/delete */
export async function pictureControllerDeletePictureV1(body: API.DeletePictureDto, options?: { [key: string]: any }) {
    return ryRequest.request<API.DeletePictureVo>('/api/v1/picture/delete', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 删除图片(管理员) POST /api/v1/picture/delete/batch */
export async function pictureControllerDeletePictureByIdsV1(
    body: API.DeleteBatchPictureDto,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.DeletePictureVo>('/api/v1/picture/delete/batch', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 更新图片(非管理员) POST /api/v1/picture/edit */
export async function pictureControllerEditPictureV1(body: API.UpdatePictureDto, options?: { [key: string]: any }) {
    return ryRequest.request<API.UpdatePictureVo>('/api/v1/picture/edit', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 批量编辑图片 POST /api/v1/picture/edit/batch */
export async function pictureControllerEditPictureByBatchV1(
    body: API.EditPictureByBatchDto,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.EditPictureBatchVo>('/api/v1/picture/edit/batch', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 根据id获取图片(管理员) GET /api/v1/picture/get/${param0} */
export async function pictureControllerGetByIdV1(
    // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
    params: API.PictureControllerGetByIdV1Params,
    options?: { [key: string]: any }
) {
    const { id: param0, ...queryParams } = params
    return ryRequest.request<API.GetPictureVo>(`/api/v1/picture/get/${param0}`, {
        method: 'GET',
        params: { ...queryParams },
        ...(options || {})
    })
}

/** 根据id获取图片(非管理员) GET /api/v1/picture/get/vo/${param0} */
export async function pictureControllerGetByIdVoV1(
    // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
    params: API.PictureControllerGetByIdVoV1Params,
    options?: { [key: string]: any }
) {
    const { id: param0, ...queryParams } = params
    return ryRequest.request<API.GetPictureVo>(`/api/v1/picture/get/vo/${param0}`, {
        method: 'GET',
        params: { ...queryParams },
        ...(options || {})
    })
}

/** 根据颜色值获取相似图片 GET /api/v1/picture/list/color */
export async function pictureControllerGetPictureByColorV1(
    // 叠加生成的Param类型 (非body参数swagger默认没有生成对象)
    params: API.PictureControllerGetPictureByColorV1Params,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.ShowPictureVo>('/api/v1/picture/list/color', {
        method: 'GET',
        params: {
            ...params
        },
        ...(options || {})
    })
}

/** 获取图片列表(管理员) POST /api/v1/picture/list/page */
export async function pictureControllerGetPictureByPageV1(body: API.QueryPictureDto, options?: { [key: string]: any }) {
    return ryRequest.request<API.PictureVo>('/api/v1/picture/list/page', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 获取图片列表(非管理员) POST /api/v1/picture/list/page/vo */
export async function pictureControllerGetPictureByPageVoV1(
    body: API.QueryPictureDto,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.ShowPictureVo>('/api/v1/picture/list/page/vo', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 首页查询图片 POST /api/v1/picture/query */
export async function pictureControllerQueryPictureV1(
    body: {
        searchText?: string
    },
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.ShowPictureVo>('/api/v1/picture/query', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 首页推荐图片 POST /api/v1/picture/recommend */
export async function pictureControllerRecommendPicturesV1(
    body: API.RecommendPictureDto,
    options?: { [key: string]: any }
) {
    return ryRequest.request<Omit<API.ShowPictureVo, 'data'> & { data: API.RecommendPicturePage }>(
        '/api/v1/picture/recommend',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            data: body,
            ...(options || {})
        }
    )
}

/** 审核图片(管理员) POST /api/v1/picture/review */
export async function pictureControllerReviewPictureV1(body: API.ReviewPictureDto, options?: { [key: string]: any }) {
    return ryRequest.request<any>('/api/v1/picture/review', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 获取图片标签和分类 GET /api/v1/picture/tag_category */
export async function pictureControllerListPictureTagCategoryV1(options?: { [key: string]: any }) {
    return ryRequest.request<API.TagCategoryListVo>('/api/v1/picture/tag_category', {
        method: 'GET',
        ...(options || {})
    })
}

/** 更新图片(管理员) POST /api/v1/picture/update */
export async function pictureControllerUpdatePictureV1(body: API.UpdatePictureDto, options?: { [key: string]: any }) {
    return ryRequest.request<API.UpdatePictureVo>('/api/v1/picture/update', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 上传图片 POST /api/v1/picture/upload */
export async function pictureControllerUploadFileV1(
    body: {
        id?: string
        spaceId?: string
    },
    file?: File,
    options?: { [key: string]: any }
) {
    const formData = new FormData()

    if (file) {
        formData.append('file', file)
    }

    Object.keys(body).forEach(ele => {
        const item = (body as any)[ele]

        if (item !== undefined && item !== null) {
            if (typeof item === 'object' && !(item instanceof File)) {
                if (item instanceof Array) {
                    item.forEach(f => formData.append(ele, f || ''))
                } else {
                    formData.append(ele, JSON.stringify(item))
                }
            } else {
                formData.append(ele, item)
            }
        }
    })

    return ryRequest.request<API.UploadPictureVo>('/api/v1/picture/upload', {
        method: 'POST',
        data: formData,
        ...(options || {})
    })
}

/** 批量上传图片(管理员) POST /api/v1/picture/upload/batch */
export async function pictureControllerUploadBatchV1(
    body: API.UploadBatchPictureDto,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.UploadBatchPictureVo>('/api/v1/picture/upload/batch', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 上传图片(url) POST /api/v1/picture/upload/url */
export async function pictureControllerUploadFileByUrlV1(
    body: API.UploadPictureUrlDto,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.UploadPictureVo>('/api/v1/picture/upload/url', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

/** 记录图片浏览 POST /api/v1/picture/view/record */
export async function pictureControllerRecordPictureViewV1(
    body: API.CreatePictureViewDto,
    options?: { [key: string]: any }
) {
    return ryRequest.request<API.PictureViewVo>('/api/v1/picture/view/record', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        data: body,
        ...(options || {})
    })
}

export async function recordHomeExposures(feedId: string, pictureIds: string[]) {
    const result = await ryRequest.request<{ code: number; message: string }>('/api/v1/picture/recommend/exposures', {
        method: 'POST',
        data: { feedId, pictureIds },
        cancelOnRouteChange: false
    })
    if (result.code !== 1) throw new Error(result.message)
}
