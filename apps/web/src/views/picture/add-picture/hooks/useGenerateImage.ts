import { computed, onBeforeUnmount, ref } from 'vue'
import {
    pictureControllerGenerateImageV1,
    pictureControllerGetGenerateImageTaskByReferenceV1,
    pictureControllerGetGenerateImageTaskV1
} from '@/api/picture'
import { message } from 'ant-design-vue'

const GENERATE_IMAGE_POINTS = 5
const REFERENCE_IMAGE_GENERATE_POINTS = GENERATE_IMAGE_POINTS * 2

export type GenerateMode = 'text' | 'image'

export const useGenerateImageByAi = () => {
    const imageUrl = ref('')
    const text = ref('')
    const loading = ref(false)
    const generateMode = ref<GenerateMode>('text')
    const referenceImageFile = ref<File>()
    const referenceImageUrl = ref('')
    const editingResult = ref(false)
    const showEditor = computed(() => !imageUrl.value || editingResult.value)
    const points = computed(() =>
        generateMode.value === 'image' ? REFERENCE_IMAGE_GENERATE_POINTS : GENERATE_IMAGE_POINTS
    )
    let pollingTimer: ReturnType<typeof setTimeout> | undefined
    let disposed = false

    const poll = (taskId: string) => {
        pollingTimer = setTimeout(async () => {
            try {
                const response = await pictureControllerGenerateImageV1({ taskId })
                if (disposed) return
                const output = response.data?.output
                if (response.code === 1 && ['PENDING', 'RUNNING'].includes(output?.task_status)) {
                    poll(taskId)
                    return
                }
                const result = output?.results?.[0]?.url
                if (response.code === 1 && output?.task_status === 'SUCCEEDED' && result) {
                    imageUrl.value = result
                    editingResult.value = false
                    message.success('生成成功')
                } else {
                    message.error('生成失败，请重试')
                }
            } catch {
                if (!disposed) message.error('获取生图任务失败')
            }
            loading.value = false
        }, 3000)
    }

    const handleReferenceImageChange = (file: File) => {
        const isSupportedImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
        if (!isSupportedImage) {
            message.error('参考图仅支持 JPG、PNG、WEBP 格式')
            return false
        }
        if (referenceImageUrl.value) {
            URL.revokeObjectURL(referenceImageUrl.value)
        }
        referenceImageFile.value = file
        referenceImageUrl.value = URL.createObjectURL(file)
        generateMode.value = 'image'
        return false
    }

    const clearReferenceImage = () => {
        if (referenceImageUrl.value) {
            URL.revokeObjectURL(referenceImageUrl.value)
        }
        referenceImageFile.value = undefined
        referenceImageUrl.value = ''
        generateMode.value = 'text'
    }

    const createTask = async () => {
        if (generateMode.value === 'image' && referenceImageFile.value) {
            return await pictureControllerGetGenerateImageTaskByReferenceV1(
                {
                    prompt: text.value
                },
                referenceImageFile.value
            )
        }
        return await pictureControllerGetGenerateImageTaskV1({
            text: text.value
        })
    }

    const handleGenerateImageTaskByAi = async () => {
        if (loading.value) return
        try {
            if (generateMode.value === 'text' && !text.value.trim()) {
                message.warning('请输入提示词')
                return
            }
            if (generateMode.value === 'image' && !referenceImageFile.value) {
                message.warning('请上传参考图')
                return
            }
            loading.value = true
            const res = await createTask()
            if (disposed) return
            if (res.code === 1 && res.data?.output?.task_id) {
                poll(res.data.output.task_id)
            } else {
                loading.value = false
                if (res.code === 40002) message.warning('积分不足，请签到或明日再来')
                else message.error(res.message || '生成图片失败')
            }
        } catch {
            loading.value = false
            if (!disposed) message.error('生成图片失败')
        }
    }

    onBeforeUnmount(() => {
        disposed = true
        clearTimeout(pollingTimer)
        clearReferenceImage()
    })

    return {
        handleGenerateImageTaskByAi,
        text,
        loading,
        imageUrl,
        points,
        showEditor,
        editingResult,
        generateMode,
        referenceImageFile,
        referenceImageUrl,
        handleReferenceImageChange,
        clearReferenceImage
    }
}
