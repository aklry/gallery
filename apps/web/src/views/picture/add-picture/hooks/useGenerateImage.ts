import { onBeforeUnmount, ref } from 'vue'
import {
    pictureControllerGenerateImageV1,
    pictureControllerGetGenerateImageTaskByReferenceV1,
    pictureControllerGetGenerateImageTaskV1
} from '@/api/picture'
import { message } from 'ant-design-vue'

const GENERATE_IMAGE_POINTS = 5
const REFERENCE_IMAGE_GENERATE_POINTS = GENERATE_IMAGE_POINTS * 2

export type GenerateMode = 'text' | 'image'

export const useGenerateImageByAi = (setUrl: (url: string) => void) => {
    const taskId = ref('')
    const imageUrl = ref('')
    const text = ref('')
    const loading = ref(false)
    const generateMode = ref<GenerateMode>('text')
    const referenceImageFile = ref<File>()
    const referenceImageUrl = ref('')
    let pollingTimer: ReturnType<typeof setInterval> | null = null

    const clear = () => {
        if (pollingTimer) {
            clearInterval(pollingTimer)
            pollingTimer = null
            taskId.value = ''
        }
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
        if (referenceImageFile.value) {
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
            if (res.code === 1) {
                const deductedPoints = referenceImageFile.value
                    ? REFERENCE_IMAGE_GENERATE_POINTS
                    : GENERATE_IMAGE_POINTS
                message.info(`已扣除 ${deductedPoints} 积分`)
                taskId.value = res.data.output.task_id
                startPolling()
            } else if (res.code === 40002) {
                loading.value = false
                message.warning('积分不足，请签到或明日再来')
                clear()
            } else {
                loading.value = false
                clear()
            }
        } catch (error) {
            loading.value = false
            message.error('生成图片失败')
            clear()
        }
    }

    const startPolling = () => {
        pollingTimer = setInterval(async () => {
            try {
                const res = await pictureControllerGenerateImageV1({
                    taskId: taskId.value
                })
                if (res.code === 1) {
                    const taskOutput = res.data.output
                    if (taskOutput.task_status === 'SUCCEEDED') {
                        setUrl(taskOutput.results[0].url)
                        loading.value = false
                        message.success('生成成功')
                        clear()
                    }
                }
            } catch (error) {
                loading.value = false
                message.error('获取生图任务失败')
                clear()
            }
        }, 3000)
    }

    onBeforeUnmount(() => {
        clear()
        clearReferenceImage()
    })

    return {
        handleGenerateImageTaskByAi,
        text,
        loading,
        imageUrl,
        generateMode,
        referenceImageFile,
        referenceImageUrl,
        handleReferenceImageChange,
        clearReferenceImage
    }
}
