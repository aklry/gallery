<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { FolderOpenOutlined, LoadingOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import { getDesktopBridge } from '@/platform/desktop'
import { createDesktopBatchUpload, type QueueItem } from '../hooks/useDesktopBatchUpload'

const props = defineProps<{ spaceId?: string }>()
const model = createDesktopBatchUpload()
const selecting = ref(false)

const statusText: Record<QueueItem['status'], string> = {
    pending: '等待上传',
    reading: '读取文件',
    uploading: '正在上传',
    success: '上传成功',
    failed: '上传失败'
}

const successCount = computed(() => model.items.value.filter(item => item.status === 'success').length)
const failedCount = computed(() => model.items.value.filter(item => item.status === 'failed').length)
const hasFailedItems = computed(() => failedCount.value > 0)

const selectImages = async () => {
    const bridge = getDesktopBridge()
    if (!bridge?.isDesktop) return

    selecting.value = true
    try {
        const images = await bridge.selectImages()
        if (model.enqueue(images) > 0) void model.start(props.spaceId)
    } finally {
        selecting.value = false
    }
}

const retry = (item: QueueItem) => {
    void model.retry(item)
}

const retryAll = () => {
    void model.retryAllFailed()
}

onBeforeUnmount(model.stop)
</script>

<template>
    <section class="mt-5 border-t border-gray-100 pt-5" aria-label="桌面批量导入">
        <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
                <h3 class="m-0 text-sm font-semibold text-gray-800">导入本地图片</h3>
                <p class="mb-0 mt-1 text-xs text-gray-500">单次最多 100 张，每张不超过 2 MB</p>
            </div>
            <a-button type="primary" :loading="selecting" @click="selectImages">
                <template #icon><FolderOpenOutlined /></template>
                选择图片
            </a-button>
        </div>

        <div v-if="model.items.value.length" class="mt-4 overflow-hidden border border-gray-200">
            <div
                v-for="item in model.items.value"
                :key="item.source.id"
                class="flex items-center gap-3 border-b border-gray-100 px-3 py-2 last:border-b-0"
            >
                <span class="min-w-0 flex-1 truncate text-sm text-gray-700">{{ item.source.name }}</span>
                <span
                    class="shrink-0 text-xs"
                    :class="
                        item.status === 'failed'
                            ? 'text-red-600'
                            : item.status === 'success'
                              ? 'text-emerald-600'
                              : 'text-gray-500'
                    "
                >
                    <LoadingOutlined v-if="item.status === 'reading' || item.status === 'uploading'" class="mr-1" />
                    {{ statusText[item.status] }}
                </span>
                <a-tooltip v-if="item.status === 'failed'" :title="item.error || '上传失败'">
                    <a-button size="small" type="link" @click="retry(item)">
                        <template #icon><ReloadOutlined /></template>
                        重试
                    </a-button>
                </a-tooltip>
            </div>
        </div>

        <div
            v-if="model.items.value.length"
            class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500"
        >
            <span>成功 {{ successCount }}，失败 {{ failedCount }}</span>
            <a-button v-if="hasFailedItems" size="small" @click="retryAll">
                <template #icon><ReloadOutlined /></template>
                重试全部失败项
            </a-button>
        </div>
    </section>
</template>
