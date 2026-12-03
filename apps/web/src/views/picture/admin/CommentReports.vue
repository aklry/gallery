<script setup lang="ts">
import { ref } from 'vue'
import { message } from 'ant-design-vue'
import request from '@/services'

interface ReportedComment {
    id: string
    userName: string
    content: string
    reportCount: number
}

interface ResponseBody<T> {
    code: number
    message: string
    data: T
}

const visible = ref(false)
const loading = ref(false)
const loadError = ref('')
const hidingId = ref('')
const rows = ref<ReportedComment[]>([])
const current = ref(1)
const total = ref(0)
const pageSize = 10
let requestNumber = 0

async function loadPage(page: number) {
    const sequence = ++requestNumber
    loading.value = true
    loadError.value = ''
    try {
        const result = await request.post<ResponseBody<{ list: ReportedComment[]; total: number }>>(
            '/api/v1/picture-comment/admin/reports',
            { data: { current: page, pageSize } }
        )
        if (sequence !== requestNumber) return
        if (result.code !== 1) throw new Error(result.message || '加载举报失败')
        const lastPage = Math.max(1, Math.ceil(result.data.total / pageSize))
        if (page > lastPage) {
            await loadPage(lastPage)
            return
        }
        current.value = page
        rows.value = result.data.list
        total.value = result.data.total
    } catch (error) {
        if (sequence === requestNumber) loadError.value = error instanceof Error ? error.message : '加载举报失败'
    } finally {
        if (sequence === requestNumber) loading.value = false
    }
}

function openReports() {
    visible.value = true
    void loadPage(1)
}

async function hideComment(id: string) {
    if (hidingId.value) return
    hidingId.value = id
    try {
        const result = await request.post<ResponseBody<unknown>>('/api/v1/picture-comment/admin/hide', { data: { id } })
        if (result.code !== 1) throw new Error(result.message || '隐藏失败')
        message.success('已隐藏评论')
        await loadPage(current.value)
    } catch (error) {
        message.error(error instanceof Error ? error.message : '隐藏失败')
    } finally {
        hidingId.value = ''
    }
}
</script>

<template>
    <a-button size="large" @click="openReports">评论举报</a-button>
    <a-drawer v-model:open="visible" title="评论举报" width="min(520px, 100vw)">
        <a-alert v-if="loadError" type="error" :message="loadError" show-icon>
            <template #action><a-button size="small" @click="loadPage(current)">重试</a-button></template>
        </a-alert>
        <a-list v-else :loading="loading" :data-source="rows" :locale="{ emptyText: '暂无被举报的评论' }">
            <template #renderItem="{ item }">
                <a-list-item>
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center justify-between gap-3">
                            <strong>{{ item.userName }}</strong>
                            <span class="text-gray-500">{{ item.reportCount }} 人举报</span>
                        </div>
                        <p class="my-2 whitespace-pre-wrap break-words">{{ item.content }}</p>
                        <a-popconfirm
                            title="隐藏后，这条评论及其回复将从图片详情移除。确定隐藏？"
                            ok-text="隐藏"
                            cancel-text="取消"
                            @confirm="hideComment(item.id)"
                        >
                            <a-button size="small" danger :disabled="!!hidingId" :loading="hidingId === item.id">
                                隐藏评论
                            </a-button>
                        </a-popconfirm>
                    </div>
                </a-list-item>
            </template>
        </a-list>
        <a-pagination
            v-if="!loadError && total > pageSize"
            class="mt-4"
            :current="current"
            :page-size="pageSize"
            :total="total"
            :show-size-changer="false"
            @change="loadPage"
        />
    </a-drawer>
</template>
