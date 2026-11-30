import { ref, reactive, computed, watch, onMounted, useTemplateRef } from 'vue'
import {
    pictureControllerUpdatePictureV1,
    pictureControllerEditPictureV1,
    pictureControllerUploadFileByUrlV1,
    pictureControllerGetByIdVoV1
} from '@/api/picture'
import { message } from 'ant-design-vue'
import { useRoute, useRouter } from 'vue-router'
import usePictureStore from '@/store/modules/picture'
import { useUserStore } from '@/store/modules/user'
import { storeToRefs } from 'pinia'
import { UserRole } from '@/constants'
import ImageExpand from '@/components/image-expand/index.vue'
import { useGenerateImageByAi } from './useGenerateImage'
import { tagControllerAiCreateTagV1 } from '@/api/tag'
import { pictureDetailCache } from '@/utils/picture-detail-cache'

const useAddPicture = () => {
    const pictureStore = usePictureStore()
    const { tag_category } = storeToRefs(pictureStore)
    const imageExpand = useTemplateRef<InstanceType<typeof ImageExpand>>('imageExpandRef')
    const userStore = useUserStore()
    const { loginUser } = storeToRefs(userStore)
    const route = useRoute()
    const router = useRouter()
    const id = route.query?.id as string
    const spaceId = route.query?.spaceId as string
    const picture = ref<API.UploadPictureVoModel>()
    const url = ref<string>('')
    const {
        handleGenerateImageTaskByAi,
        text,
        loading: generateLoading,
        imageUrl: generatedUrl,
        editingResult,
        showEditor,
        points,
        generateMode,
        referenceImageUrl,
        handleReferenceImageChange,
        clearReferenceImage
    } = useGenerateImageByAi()
    const openCropperModal = ref(false)
    const openExpandModal = ref(false)
    const openAiEditModal = ref(false)
    const handleUploadSuccess = (result: API.UploadPictureVoModel & { tags?: string[] }) => {
        if (pictureInfo.id && pictureInfo.id !== result.id) pictureInfo.tags = []
        if (result.tags?.length) pictureInfo.tags = [...new Set([...pictureInfo.tags, ...result.tags])]
        picture.value = result
        pictureInfo.name = result.filename
        pictureInfo.id = result.id
    }
    const loading = ref<boolean>(false)
    const uploadLoading = ref<boolean>(false)
    const pictureInfo = reactive<API.UpdatePictureDto>({
        id: '',
        introduction: '',
        name: '',
        category: '',
        tags: []
    })
    const handleUpdatePicture = async () => {
        try {
            loading.value = true
            let res: API.UpdatePictureVo
            if (loginUser.value?.userRole === UserRole.ADMIN) {
                res = await pictureControllerUpdatePictureV1(pictureInfo)
            } else {
                res = await pictureControllerEditPictureV1(pictureInfo)
            }
            if (res.data) {
                const targetId = (id || pictureInfo.id) as string | undefined
                if (targetId) {
                    pictureDetailCache.invalidate(targetId)
                }
                message.success(`${id ? '修改成功' : '创建成功'}`)
                if (!tagSpaceId.value) pictureStore.tag_category_loaded = false
                router.replace(tagSpaceId.value ? `/space/${tagSpaceId.value}` : '/')
            } else {
                message.error(res.message)
            }
        } catch (error) {
            message.error('创建失败')
        } finally {
            loading.value = false
        }
    }

    const uploadByUrl = async (sourceUrl: string) => {
        if (uploadLoading.value) return
        uploadLoading.value = true
        if (!sourceUrl) {
            message.error('请输入图片链接')
            uploadLoading.value = false
            return
        }
        try {
            const res = await pictureControllerUploadFileByUrlV1({ url: sourceUrl, spaceId, id })
            if (res.code === 1) {
                message.success('上传成功')
                handleUploadSuccess(res.data)
                pictureInfo.url = res.data.url
                pictureInfo.thumbnailUrl = res.data.thumbnailUrl
            } else {
                message.error(res.message)
            }
        } catch (error) {
            message.error('上传失败')
        } finally {
            uploadLoading.value = false
        }
    }

    const handleUploadPictureByUrl = () => uploadByUrl(url.value)
    const saveGeneratedPicture = () => uploadByUrl(generatedUrl.value)

    const handleCropSuccess = (cropPicture: API.UploadPictureVoModel) => {
        handleUploadSuccess(cropPicture)
        openCropperModal.value = false
        imageExpand.value?.setApplyLoading(false)
    }
    const handleExpandSuccess = async (expandPictureUrl: string) => {
        url.value = expandPictureUrl
        await handleUploadPictureByUrl()
        openExpandModal.value = false
    }
    const handleAiEditSuccess = async (editPictureUrl: string) => {
        url.value = editPictureUrl
        await handleUploadPictureByUrl()
        openAiEditModal.value = false
    }

    onMounted(async () => {
        if (!pictureStore.tag_category_loaded) {
            void pictureStore.getTagCategory()
        }

        if (id) {
            try {
                const res = await pictureControllerGetByIdVoV1({ id })
                if (res.code === 1) {
                    Object.assign(pictureInfo, {
                        id: res.data.id,
                        name: res.data.name,
                        introduction: res.data.introduction,
                        category: res.data.category,
                        tags: Array.isArray(res.data.tags) ? res.data.tags : []
                    })
                    picture.value = {
                        id: res.data.id,
                        url: res.data.url,
                        spaceId: res.data.spaceId,
                        filename: res.data.name,
                        picScale: res.data.picScale,
                        width: res.data.picWidth,
                        height: res.data.picHeight,
                        fileSize: res.data.picSize,
                        format: res.data.picFormat,
                        thumbnailUrl: res.data.thumbnailUrl,
                        color: res.data.picColor
                    }
                }
            } catch (error) {
                message.error('获取数据失败，请重试')
            }
        }
    })

    const suggestions = ref<string[]>([])
    const pendingTags = computed(() => suggestions.value.filter(tag => !pictureInfo.tags.includes(tag)))
    const acceptTag = (tag: string) => {
        if (!pictureInfo.tags.includes(tag)) pictureInfo.tags.push(tag)
    }
    const tagSpaceId = computed(() => picture.value?.spaceId || spaceId)
    watch(
        picture,
        () => {
            suggestions.value = []
        },
        { flush: 'sync' }
    )
    const generateTagsLoading = ref(false)
    const handleGenerateTags = async () => {
        if (generateTagsLoading.value) return
        const target = picture.value
        const picUrl = target?.url
        if (!picUrl) {
            message.warning('请先成功上传图片')
            return
        }
        generateTagsLoading.value = true
        try {
            const res = await tagControllerAiCreateTagV1({
                picUrl,
                picId: target.id
            })
            if (target !== picture.value) return
            if (res.code === 1 && Array.isArray(res.data)) {
                if (loginUser.value?.userRole !== UserRole.ADMIN) message.info('已扣除 5 积分')
                suggestions.value = res.data
                if (!pendingTags.value.length) message.info('没有新的候选标签')
            } else if (res.code === 50004) {
                suggestions.value = []
                message.info(
                    loginUser.value?.userRole === UserRole.ADMIN
                        ? 'AI 未返回可用标签，本次未扣积分'
                        : 'AI 未返回可用标签，5 积分已退回'
                )
            } else if (res.code === 40002) {
                message.warning('积分不足，请签到或明日再来')
            } else {
                message.error('AI 标签识别失败，请稍后重试')
            }
        } catch (e) {
            message.error('AI 标签提取失败')
        } finally {
            generateTagsLoading.value = false
        }
    }

    return {
        pictureInfo,
        picture,
        url,
        handleUploadSuccess,
        handleUpdatePicture,
        loading,
        tag_category,
        id,
        spaceId,
        uploadLoading,
        openCropperModal,
        handleUploadPictureByUrl,
        handleCropSuccess,
        handleExpandSuccess,
        handleGenerateImageTaskByAi,
        openExpandModal,
        text,
        generateLoading,
        generatedUrl,
        editingResult,
        showEditor,
        saveGeneratedPicture,
        generationCost: computed(() => (loginUser.value?.userRole === UserRole.ADMIN ? 0 : points.value)),
        generateMode,
        referenceImageUrl,
        handleReferenceImageChange,
        clearReferenceImage,
        handleGenerateTags,
        generateTagsLoading,
        pendingTags,
        acceptTag,
        tagSpaceId,
        openAiEditModal,
        handleAiEditSuccess
    }
}

export default useAddPicture
