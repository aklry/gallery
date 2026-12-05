<template>
    <view class="album-page">
        <view v-if="space">
            <view class="album-heading">
                <view class="detail-cover">
                    <AlbumCover :src="coverSrc" :team="space.spaceType === 1" />
                </view>
                <view class="album-info">
                    <text class="kind">{{ space.spaceType ? '团队空间' : '个人空间' }}</text>
                    <text class="title">{{ space.spaceName }}</text>
                    <text class="caption">{{ total }} 张照片</text>
                    <button
                        v-if="space.canManageCover"
                        class="cover-toggle"
                        :disabled="coverSaving || busy"
                        @tap="toggleCoverEditor"
                    >
                        {{ coverEditor ? '取消更换' : '更换封面' }}
                    </button>
                </view>
            </view>
            <view v-if="coverEditor && space.canManageCover" class="panel cover-panel">
                <view class="toolbar cover-options">
                    <button
                        class="secondary"
                        :disabled="coverSaving || busy || !photos.length"
                        @tap="selectingCover = !selectingCover"
                    >
                        {{ selectingCover ? '取消选图' : '从空间选图' }}
                    </button>
                    <button class="action" :disabled="coverSaving || busy" @tap="pickCoverFile">
                        {{ coverSaving ? '保存中…' : '从手机上传' }}
                    </button>
                </view>
                <button
                    v-if="space.coverUrl"
                    class="cover-toggle"
                    :disabled="coverSaving || busy"
                    @tap="chooseExistingCover(null)"
                >
                    恢复自动封面
                </button>
                <text v-if="coverError" class="caption cover-error">{{ coverError }}</text>
            </view>
            <view v-if="!coverEditor && (canUpload || canInvite)" class="toolbar album-actions">
                <button v-if="canUpload" class="action" :disabled="busy || loading" @tap="choosePhotos">
                    {{ progress || (failedCount ? '重新选图' : '＋ 上传照片') }}
                </button>
                <button v-if="canInvite" class="secondary" :disabled="preparing" @tap="prepareInvite">
                    {{ preparing ? '准备中…' : '邀请成员' }}
                </button>
            </view>
            <view v-if="uploads.length" class="panel">
                <text class="section-title">本次上传</text>
                <view class="grid">
                    <view v-for="item in uploads" :key="item.key">
                        <image class="photo" mode="aspectFill" :src="item.path" />
                        <text class="caption">{{ item.error || uploadLabels[item.status] }}</text>
                    </view>
                </view>
                <button
                    v-if="failedCount && canUpload"
                    class="secondary"
                    :disabled="busy || loading"
                    @tap="retryFailed"
                >
                    重试失败的 {{ failedCount }} 张
                </button>
            </view>
            <view v-if="invite && canInvite && !coverEditor" class="panel share-panel">
                <text class="section-title">邀请一位好友</text>
                <text class="caption">有效至 {{ expiryLabel }}，新成员加入后可查看照片。</text>
                <button class="action" open-type="share">发送微信邀请卡</button>
            </view>
        </view>
        <view v-if="photos.length" class="photo-section">
            <text class="section-title">{{ selectingCover ? '轻点一张照片设为封面' : '全部照片' }}</text>
            <view class="grid">
                <image
                    v-for="photo in photos"
                    :key="photo.id"
                    class="photo"
                    :class="{ 'photo--selectable': selectingCover }"
                    mode="aspectFill"
                    lazy-load
                    :src="photo.thumbnailUrl || photo.url"
                    @tap="handlePhotoTap(photo.id)"
                />
            </view>
        </view>
        <view v-if="loading" class="status">正在加载相册…</view>
        <view v-else-if="error" class="status" @tap="load(!space)">{{ error }} · 点击重试</view>
        <view v-else-if="!photos.length" class="state-card">
            <text class="state-title">相册里还没有照片</text>
            <text v-if="canUpload" class="caption">点上方「上传照片」，添加第一张。</text>
        </view>
        <view v-else-if="photos.length < total" class="status" @tap="load(false)">加载更多</view>
    </view>
</template>
<script setup lang="ts">
import AlbumCover from './album-cover.vue'
import { computed, ref } from 'vue'
import { onLoad, onReachBottom, onShareAppMessage } from '@dcloudio/uni-app'
import {
    getSpace,
    getShareInvite,
    setCoverPicture,
    uploadSpaceCover,
    uploadSpacePhoto,
    type CoverResult,
    type SpaceDetail
} from '@/api/space'
import { listPictures } from '@/api/picture'
import type { PictureItem } from '@/api/types'

const id = ref('')
const space = ref<SpaceDetail | null>(null)
const photos = ref<PictureItem[]>([])
const total = ref(0)
const loading = ref(false)
const busy = ref(false)
const preparing = ref(false)
const error = ref('')
const progress = ref('')
const uploadLabels = { pending: '等待上传', sending: '上传中', done: '已上传', failed: '上传失败' }
interface UploadItem {
    key: string
    path: string
    status: keyof typeof uploadLabels
    error: string
}
const uploads = ref<UploadItem[]>([])
const failedCount = computed(() => uploads.value.filter(item => item.status === 'failed').length)
const coverEditor = ref(false)
const selectingCover = ref(false)
const coverSaving = ref(false)
const coverError = ref('')
const coverSrc = computed(() => space.value?.coverUrl || photos.value[0]?.thumbnailUrl || photos.value[0]?.url)
const invite = ref<Awaited<ReturnType<typeof getShareInvite>> | null>(null)
const expiryLabel = computed(() => (invite.value ? new Date(invite.value.expireTime).toLocaleTimeString() : ''))
const canUpload = computed(() => space.value?.permissions.includes('picture:upload'))
const canInvite = computed(() => space.value?.spaceType === 1 && space.value.permissions.includes('space:invite'))
let nextPage = 1

async function load(reset: boolean) {
    if (!id.value) {
        error.value = '缺少空间信息'
        return
    }
    if (loading.value) return
    loading.value = true
    error.value = ''
    try {
        if (reset) {
            space.value = null
            photos.value = []
            nextPage = 1
            space.value = await getSpace(id.value)
            total.value = Number(space.value.totalCount)
        }
        const result = await listPictures({
            spaceId: id.value,
            current: String(nextPage),
            pageSize: '18',
            sortField: 'createTime',
            sortOrder: 'desc'
        })
        photos.value.push(...result.list)
        total.value = result.total
        nextPage++
    } catch (err) {
        error.value = err instanceof Error ? err.message : '加载失败'
    } finally {
        loading.value = false
    }
}
function handlePhotoTap(photoId: string) {
    if (selectingCover.value) {
        void chooseExistingCover(photoId)
        return
    }
    uni.navigateTo({ url: '/pages/picture/detail/index?id=' + encodeURIComponent(photoId) })
}

function toggleCoverEditor() {
    coverEditor.value = !coverEditor.value
    selectingCover.value = false
    coverError.value = ''
}

async function saveCover(save: () => Promise<CoverResult | undefined>) {
    if (!space.value?.canManageCover || coverSaving.value || busy.value) return
    coverSaving.value = true
    coverError.value = ''
    try {
        const result = await save()
        if (!result) return
        space.value.coverUrl = result.coverUrl
        coverEditor.value = false
        selectingCover.value = false
        uni.showToast({ title: result.coverUrl ? '封面已更新' : '已恢复自动封面' })
    } catch (err) {
        if (!String((err as { errMsg?: string })?.errMsg).includes('cancel')) {
            coverError.value = err instanceof Error ? err.message : '封面保存失败，请重试'
        }
    } finally {
        coverSaving.value = false
    }
}

function chooseExistingCover(photoId: string | null) {
    return saveCover(() => setCoverPicture(id.value, photoId))
}

function pickCoverFile() {
    return saveCover(async () => {
        const { tempFilePaths } = await uni.chooseImage({ count: 1, sourceType: ['album'], sizeType: ['compressed'] })
        if (Array.isArray(tempFilePaths) && tempFilePaths[0]) return uploadSpaceCover(id.value, tempFilePaths[0])
    })
}

async function choosePhotos() {
    if (busy.value || loading.value || !canUpload.value) return
    busy.value = true
    try {
        const selected = await uni.chooseImage({ count: 9, sourceType: ['album'], sizeType: ['original'] })
        const paths = selected.tempFilePaths
        if (!Array.isArray(paths) || !paths.length) return
        uploads.value = paths.map(path => ({
            key: Date.now().toString(36) + Math.random().toString(36).slice(2).padEnd(16, '0'),
            path,
            status: 'pending',
            error: ''
        }))
        await sendPhotos(uploads.value)
    } catch (err) {
        if (!String((err as { errMsg?: string })?.errMsg).includes('cancel'))
            uni.showToast({ title: '无法读取手机相册', icon: 'none' })
    } finally {
        progress.value = ''
        busy.value = false
    }
}
async function sendPhotos(items: UploadItem[]) {
    let saved = 0
    for (const [index, item] of items.entries()) {
        item.status = 'sending'
        item.error = ''
        progress.value = '上传中 ' + (index + 1) + '/' + items.length
        try {
            await uploadSpacePhoto(id.value, item.path, item.key)
            item.status = 'done'
            saved++
        } catch (err) {
            item.status = 'failed'
            item.error = err instanceof Error ? err.message : '上传失败'
        }
    }
    if (saved) await load(true)
    if (!failedCount.value) {
        uni.showToast({ title: '已上传 ' + uploads.value.length + ' 张' })
        uploads.value = []
    }
}

async function retryFailed() {
    if (busy.value || loading.value || !canUpload.value) return
    busy.value = true
    try {
        await sendPhotos(uploads.value.filter(item => item.status === 'failed'))
    } finally {
        progress.value = ''
        busy.value = false
    }
}

async function prepareInvite() {
    if (preparing.value || !canInvite.value) return
    preparing.value = true
    invite.value = null
    try {
        invite.value = await getShareInvite(id.value)
    } catch {
        /* API client displays the error. */
    } finally {
        preparing.value = false
    }
}
onLoad(options => {
    id.value = String(options?.id || '')
    // #ifdef MP-WEIXIN
    uni.hideShareMenu({ hideShareItems: ['shareAppMessage', 'shareTimeline'] })
    // #endif
    void load(true)
})
onReachBottom(() => {
    if (!busy.value && photos.value.length < total.value && !error.value) void load(false)
})
onShareAppMessage(() => {
    const card = invite.value
    if (!card || !space.value || !canInvite.value) return { title: '我的空间', path: '/pages/space/index' }
    const name = encodeURIComponent(space.value.spaceName)
    invite.value = null
    return {
        title: '邀请你加入「' + space.value.spaceName + '」',
        path:
            '/pages/space/invite?spaceId=' +
            encodeURIComponent(id.value) +
            '&inviteId=' +
            encodeURIComponent(card.id) +
            '&code=' +
            card.code +
            '&name=' +
            name,
        imageUrl: '/static/space_active.png'
    }
})
</script>
<style scoped lang="scss" src="./album.scss"></style>
