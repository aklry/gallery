import { onUnmounted, ref, toRefs } from 'vue'
import { ImageExpandProps } from '../types'
import { pictureControllerCreateAiExpandPictureTaskV1, pictureControllerGetAiExpandPictureTaskV1 } from '@/api/picture'
import { message } from 'ant-design-vue'
import { createIntervalPoller } from './poller'

export const useImageExpand = (props: ImageExpandProps) => {
    const resultImageUrl = ref('')
    const loading = ref(false)
    const applyLoading = ref(false)
    const taskId = ref('')
    const { picture } = toRefs(props)

    const clearPolling = () => {
        poller.clear()
        taskId.value = ''
    }

    const poller = createIntervalPoller(async () => {
        try {
            const res = await pictureControllerGetAiExpandPictureTaskV1({
                taskId: taskId.value
            })

            if (res.code !== 1) {
                loading.value = false
                clearPolling()
                return
            }

            const taskOutput = res.data.output
            if (taskOutput.task_status === 'SUCCEEDED') {
                message.success('扩图任务成功')
                resultImageUrl.value = taskOutput.output_image_url as string
                loading.value = false
                clearPolling()
                return
            }

            if (taskOutput.task_status === 'FAILED') {
                loading.value = false
                const errorMessage = res.data.output.message
                if (
                    (errorMessage?.includes('size') && errorMessage?.includes('small')) ||
                    errorMessage?.includes('large')
                ) {
                    message.error('图片尺寸小于512*512或大于4096*4096,无法扩图')
                } else {
                    message.error(res.data.output.message)
                }
                clearPolling()
            }
        } catch (error) {
            loading.value = false
            message.error('获取扩图任务失败')
            clearPolling()
        }
    }, 3000)

    const handleApply = async () => {
        applyLoading.value = true
        try {
            await props.onSuccess?.(resultImageUrl.value)
        } finally {
            applyLoading.value = false
        }
    }

    const handleGenerate = async () => {
        loading.value = true
        clearPolling()

        try {
            if (!picture?.value?.id) {
                loading.value = false
                return
            }
            const res = await pictureControllerCreateAiExpandPictureTaskV1({
                pictureId: picture?.value?.id,
                aiExpandPictureCreateDto: {
                    url: picture?.value?.url,
                    xScale: 2,
                    yScale: 2
                }
            })
            if (res.code === 1) {
                message.info('已扣除 5 积分')
                message.success('生成中,请耐心等待')
                taskId.value = res.data.output.task_id
                poller.start()
            } else if (res.code === 40002) {
                loading.value = false
                clearPolling()
                message.warning('积分不足，请签到或明日再来')
            } else {
                loading.value = false
                clearPolling()
                message.error(res.message || '生成失败')
            }
        } catch (error) {
            loading.value = false
            clearPolling()
            message.error('生成失败')
        }
    }

    const setApplyLoading = (loading: boolean) => {
        applyLoading.value = loading
    }

    onUnmounted(() => {
        clearPolling()
    })

    return {
        resultImageUrl,
        handleGenerate,
        handleApply,
        applyLoading,
        loading,
        setApplyLoading
    }
}
