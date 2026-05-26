import { onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { notification } from 'ant-design-vue'
import {
    parseStreamMessagePayload,
    resolveMessageNotificationTitle,
    resolveMessageTarget
} from './useMessageStream.helpers'

export function useMessageStream() {
    const router = useRouter()
    let eventSource: EventSource | null = null
    let disposed = false

    onMounted(() => {
        disposed = false
        eventSource = new EventSource(
            `${import.meta.env.VITE_APP_BASE_URL}${import.meta.env.VITE_APP_API_BASE_URL}/message/stream`,
            {
                withCredentials: true
            }
        )

        eventSource.addEventListener('message', e => {
            if (disposed) {
                return
            }
            const data = parseStreamMessagePayload(e.data)
            if (!data) {
                return
            }

            notification.info({
                message: resolveMessageNotificationTitle(data),
                description: data.content,
                placement: 'topRight',
                onClick: async () => {
                    await router.push(resolveMessageTarget(data))
                }
            })
        })

        eventSource.onerror = () => {
            if (disposed) {
                eventSource?.close()
                eventSource = null
            }
        }
    })

    onUnmounted(() => {
        disposed = true
        eventSource?.close()
        eventSource = null
    })
}
