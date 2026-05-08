<template>
    <view class="page">
        <view class="hero">
            <text class="hero__eyebrow">Create</text>
            <text class="hero__title">上传你的下一张灵感图</text>
            <text class="hero__desc">支持本地选图发布，提交后将进入审核流程。</text>
        </view>

        <view class="content">
            <view
                class="upload-card"
                :class="{ 'upload-card--has-image': Boolean(form.previewUrl) }"
                @tap="handlePickImage"
            >
                <template v-if="form.previewUrl">
                    <image class="upload-card__image" :src="form.previewUrl" mode="aspectFill" />
                    <view class="upload-card__overlay">
                        <view class="upload-card__meta">
                            <text class="upload-card__filename">{{ fileMeta.name || '已选择图片' }}</text>
                            <text class="upload-card__submeta">
                                {{ fileMeta.sizeText || '待上传' }} · {{ fileMeta.dimensionText || '本地图片' }}
                            </text>
                        </view>
                        <view class="upload-card__action">重新选择</view>
                    </view>
                </template>
                <template v-else>
                    <view class="upload-card__empty">
                        <view class="upload-card__plus">+</view>
                        <text class="upload-card__empty-title">选择一张图片开始</text>
                        <text class="upload-card__empty-desc">从相册或拍摄中选择单张图片</text>
                    </view>
                </template>
            </view>

            <view class="panel">
                <view class="field">
                    <view class="field__header">
                        <view class="field__label-group">
                            <text class="field__icon">🎨</text>
                            <text class="field__label">标题</text>
                        </view>
                    </view>
                    <input
                        v-model.trim="form.name"
                        class="field__input"
                        maxlength="60"
                        placeholder="给这张图起个名字"
                        placeholder-class="field__placeholder"
                    />
                </view>

                <view class="field">
                    <view class="field__header">
                        <view class="field__label-group">
                            <text class="field__icon">📝</text>
                            <text class="field__label">简介</text>
                        </view>
                        <text class="field__count">{{ form.introduction.length }}/200</text>
                    </view>
                    <textarea
                        v-model.trim="form.introduction"
                        class="field__textarea"
                        maxlength="200"
                        placeholder="描述这张图的用途、风格或灵感来源"
                        placeholder-class="field__placeholder"
                    />
                </view>

                <view class="field">
                    <view class="field__header">
                        <view class="field__label-group">
                            <text class="field__icon">📂</text>
                            <text class="field__label">分类</text>
                        </view>
                    </view>
                    <view v-if="categoryLoading" class="helper-text">正在加载分类...</view>
                    <view v-else-if="categoryError" class="helper-text helper-text--error" @tap="loadTagCategory">
                        {{ categoryError }}，点击重试
                    </view>
                    <view v-else class="chips">
                        <view
                            v-for="category in categories"
                            :key="category"
                            class="chip"
                            :class="{ 'chip--active': form.category === category }"
                            @tap="form.category = category"
                        >
                            {{ category }}
                        </view>
                    </view>
                </view>

                <view class="field">
                    <view class="field__header">
                        <view class="field__label-group">
                            <text class="field__icon">✨</text>
                            <text class="field__label">标签</text>
                        </view>
                        <view class="field__header-actions">
                            <text class="field__count">{{ form.tags.length }}/6</text>
                            <view
                                class="ai-button"
                                :class="{ 'ai-button--loading': generateTagsLoading }"
                                @tap="handleGenerateTags"
                            >
                                <text class="ai-button__icon">🤖</text>
                                <text class="ai-button__text">{{
                                    generateTagsLoading ? '提取中...' : `AI 智能提取 (-${AI_TAG_COST}积分)`
                                }}</text>
                            </view>
                        </view>
                    </view>

                    <view class="tag-input-container" v-if="form.tags.length < 6">
                        <input
                            v-model.trim="customTagInput"
                            class="tag-input"
                            maxlength="10"
                            placeholder="输入自定义标签，按回车添加"
                            placeholder-class="tag-input__placeholder"
                            @confirm="handleAddCustomTag"
                            confirm-type="done"
                        />
                        <view class="tag-input-add" @tap="handleAddCustomTag">添加</view>
                    </view>

                    <view v-if="tagLoading" class="helper-text">正在加载标签...</view>
                    <view v-else-if="tagError" class="helper-text helper-text--error" @tap="loadTagCategory">
                        {{ tagError }}，点击重试
                    </view>
                    <view v-else class="chips">
                        <view
                            v-for="tag in tags"
                            :key="tag"
                            class="chip chip--tag"
                            :class="{ 'chip--active': form.tags.includes(tag) }"
                            @tap="toggleTag(tag)"
                        >
                            {{ tag }}
                        </view>
                    </view>
                </view>
            </view>

            <view v-if="metaSaveError && uploadedPictureId" class="recover-card">
                <text class="recover-card__title">图片已上传，但信息保存失败</text>
                <text class="recover-card__desc">{{ metaSaveError }}</text>
                <view class="recover-card__actions">
                    <view class="recover-card__button" @tap="retrySaveMetadata">重试保存信息</view>
                </view>
            </view>
        </view>

        <view class="submit-bar">
            <view class="submit-bar__content">
                <view class="submit-bar__copy">
                    <text class="submit-bar__title">{{ submitTitle }}</text>
                    <text class="submit-bar__desc">上传即表示同意平台内容规范，非管理员发布后将进入审核。</text>
                </view>
                <button class="submit-bar__button" :disabled="!canSubmit" :loading="submitting" @tap="handleSubmit">
                    发布图片
                </button>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onShow, onUnload } from '@dcloudio/uni-app'
import { createPictureByFile, editPicture, getPictureTagCategory, uploadPicture } from '@/api/picture'
import type { EditPictureParams, TagCategoryResult, UploadPictureResult } from '@/api/types'
import { getLoginUser } from '@/api/user'
import { loginWithWechat } from '@/services/auth/wechat-login'
import { aiCreateTag } from '@/api/tag'
import { getPointsBalance } from '@/api/point'

const AI_TAG_COST = 5

interface FormState {
    filePath: string
    previewUrl: string
    name: string
    introduction: string
    category: string
    tags: string[]
}

interface PickedImageFile {
    tempFilePath: string
    size?: number
    width?: number
    height?: number
}

const MAX_TAGS = 6

const form = reactive<FormState>({
    filePath: '',
    previewUrl: '',
    name: '',
    introduction: '',
    category: '',
    tags: []
})

const fileMeta = reactive({
    name: '',
    sizeText: '',
    dimensionText: ''
})

const categories = ref<string[]>([])
const tags = ref<string[]>([])
const categoryLoading = ref(false)
const tagLoading = ref(false)
const categoryError = ref('')
const tagError = ref('')
const submitting = ref(false)
const uploadedPictureId = ref('')
const uploadedPictureUrls = reactive({
    url: '',
    thumbnailUrl: ''
})
const metaSaveError = ref('')
const generateTagsLoading = ref(false)
const customTagInput = ref('')

const canSubmit = computed(() => {
    return Boolean(
        form.filePath &&
            form.name.trim() &&
            form.introduction.trim() &&
            form.category.trim() &&
            form.tags.length > 0 &&
            !submitting.value
    )
})

const submitTitle = computed(() => {
    if (submitting.value) return '正在提交'
    if (uploadedPictureId.value && metaSaveError.value) return '等待补全信息'
    return '准备发布'
})

function normalizeTagCategory(result: TagCategoryResult) {
    categories.value = Array.isArray(result.categoryList) ? result.categoryList.filter(Boolean) : []
    tags.value = Array.isArray(result.tagList) ? result.tagList.filter(Boolean).slice(0, 24) : []

    if (!form.category && categories.value.length) {
        form.category = categories.value[0]
    }
}

async function loadTagCategory() {
    categoryLoading.value = true
    tagLoading.value = true
    categoryError.value = ''
    tagError.value = ''

    try {
        const result = await getPictureTagCategory()
        normalizeTagCategory(result)
    } catch (error) {
        const message = getErrorMessage(error, '分类和标签加载失败')
        categoryError.value = message
        tagError.value = message
    } finally {
        categoryLoading.value = false
        tagLoading.value = false
    }
}

async function checkAuthAndExecute(action: () => Promise<void>) {
    try {
        await getLoginUser()
        await action()
    } catch {
        uni.showModal({
            title: '需要登录',
            content: '发布图片需要先登录，是否立即登录？',
            confirmText: '去登录',
            confirmColor: '#10b981',
            success: async res => {
                if (res.confirm) {
                    try {
                        uni.showLoading({ title: '登录中...', mask: true })
                        await loginWithWechat()
                        uni.hideLoading()
                        uni.showToast({ title: '登录成功', icon: 'success' })
                        await action()
                    } catch (error) {
                        uni.hideLoading()
                        uni.showToast({
                            title: getErrorMessage(error, '登录失败'),
                            icon: 'none'
                        })
                    }
                }
            }
        })
    }
}

function fillNameFromFile(fileName?: string) {
    if (form.name.trim()) return
    if (!fileName) return

    form.name = fileName.replace(/\.[^/.]+$/, '')
}

function formatFileSize(size?: number) {
    if (!size) return ''
    if (size < 1024) return `${size}B`
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)}KB`
    return `${(size / (1024 * 1024)).toFixed(1)}MB`
}

function updateFileMeta(file: PickedImageFile) {
    fileMeta.name = file.tempFilePath.split('/').pop() || '已选择图片'
    fileMeta.sizeText = formatFileSize(file.size)
    fileMeta.dimensionText = file.width && file.height ? `${file.width} × ${file.height}` : '本地图片'
}

async function handlePickImage() {
    uni.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sizeType: ['compressed'],
        success: result => {
            const file = result.tempFiles?.[0]
            if (!file) return

            form.filePath = file.tempFilePath
            form.previewUrl = file.tempFilePath
            updateFileMeta(file)
            fillNameFromFile(fileMeta.name)
            metaSaveError.value = ''
            uploadedPictureId.value = ''
            uploadedPictureUrls.url = ''
            uploadedPictureUrls.thumbnailUrl = ''
        }
    })
}

function toggleTag(tag: string) {
    const exists = form.tags.includes(tag)
    if (exists) {
        form.tags = form.tags.filter(item => item !== tag)
        return
    }

    if (form.tags.length >= MAX_TAGS) {
        uni.showToast({
            title: `最多选择 ${MAX_TAGS} 个标签`,
            icon: 'none'
        })
        return
    }

    form.tags = [...form.tags, tag]
}

function mergeTags(newTags: string[]) {
    if (!newTags || newTags.length === 0) return

    newTags.forEach(tag => {
        if (!form.tags.includes(tag) && form.tags.length < MAX_TAGS) {
            form.tags.push(tag)
        }
        if (!tags.value.includes(tag)) {
            tags.value.unshift(tag)
        }
    })
}

function handleAddCustomTag() {
    const tag = customTagInput.value.trim()
    if (!tag) return

    if (form.tags.includes(tag)) {
        uni.showToast({ title: '标签已存在', icon: 'none' })
        return
    }

    if (form.tags.length >= MAX_TAGS) {
        uni.showToast({ title: `最多选择 ${MAX_TAGS} 个标签`, icon: 'none' })
        return
    }

    mergeTags([tag])
    customTagInput.value = ''
}

async function handleGenerateTags() {
    if (!form.filePath) {
        uni.showToast({ title: '请先选择图片', icon: 'none' })
        return
    }

    await checkAuthAndExecute(async () => {
        // Check user points before AI call
        const { balance } = await getPointsBalance()
        if (balance < AI_TAG_COST) {
            uni.showModal({
                title: '积分不足',
                content: `AI 智能提取需要 ${AI_TAG_COST} 积分，当前积分 ${balance}。签到可获取积分。`,
                showCancel: false,
                confirmText: '知道了',
                confirmColor: '#10b981'
            })
            return
        }

        generateTagsLoading.value = true
        try {
            // If not uploaded yet, upload it first to get picUrl and picId
            if (!uploadedPictureId.value) {
                const uploaded = await uploadPicture(form.filePath, {
                    // Upload purely for AI extraction, metadata will be saved later
                })
                uploadedPictureId.value = uploaded.id
                uploadedPictureUrls.url = uploaded.url
                uploadedPictureUrls.thumbnailUrl = uploaded.thumbnailUrl
            }

            // Call AI Tag api
            const res = await aiCreateTag({
                picId: uploadedPictureId.value,
                picUrl: uploadedPictureUrls.url
            })

            if (res && res.length > 0) {
                mergeTags(res)
                uni.showToast({ title: `AI 提取成功 (-${AI_TAG_COST}积分)`, icon: 'success' })
            } else {
                uni.showToast({ title: '未能识别出标签', icon: 'none' })
            }
        } catch (error) {
            uni.showToast({
                title: getErrorMessage(error, 'AI 提取失败'),
                icon: 'none'
            })
        } finally {
            generateTagsLoading.value = false
        }
    })
}

function validateForm() {
    if (!form.filePath) return '请先选择图片'
    if (!form.name.trim()) return '请输入标题'
    if (!form.introduction.trim()) return '请输入简介'
    if (!form.category.trim()) return '请选择分类'
    if (form.tags.length === 0) return '请至少选择一个标签'
    return ''
}

function buildEditPayload(id: string): EditPictureParams {
    return {
        id,
        name: form.name.trim(),
        introduction: form.introduction.trim(),
        category: form.category.trim(),
        tags: form.tags,
        ...(uploadedPictureUrls.url ? { url: uploadedPictureUrls.url } : {}),
        ...(uploadedPictureUrls.thumbnailUrl ? { thumbnailUrl: uploadedPictureUrls.thumbnailUrl } : {})
    }
}

async function submitCreateFlow() {
    const uploaded = await createPictureByFile(form.filePath, {
        name: form.name.trim(),
        introduction: form.introduction.trim(),
        category: form.category.trim(),
        tags: form.tags
    })

    uploadedPictureId.value = uploaded.id
    uploadedPictureUrls.url = uploaded.url
    uploadedPictureUrls.thumbnailUrl = uploaded.thumbnailUrl
    return uploaded
}

async function retrySaveMetadata() {
    if (!uploadedPictureId.value || submitting.value) return

    submitting.value = true
    try {
        await editPicture(buildEditPayload(uploadedPictureId.value))
        metaSaveError.value = ''
        await handleCreateSuccess(uploadedPictureId.value)
    } catch (error) {
        metaSaveError.value = getErrorMessage(error, '信息保存失败')
        uni.showToast({
            title: metaSaveError.value,
            icon: 'none'
        })
    } finally {
        submitting.value = false
    }
}

async function handleCreateSuccess(pictureId: string) {
    uni.showToast({
        title: '图片已提交，等待审核',
        icon: 'success'
    })

    setTimeout(() => {
        uni.redirectTo({
            url: `/pages/picture/detail?id=${pictureId}`
        })
    }, 350)
}

async function handleSubmit() {
    const errorMessage = validateForm()
    if (errorMessage) {
        uni.showToast({
            title: errorMessage,
            icon: 'none'
        })
        return
    }

    await checkAuthAndExecute(async () => {
        submitting.value = true
        metaSaveError.value = ''

        try {
            if (uploadedPictureId.value) {
                // Already uploaded (e.g., by AI button)
                await editPicture(buildEditPayload(uploadedPictureId.value))
                await handleCreateSuccess(uploadedPictureId.value)
            } else {
                // Not uploaded yet
                const uploaded = await submitCreateFlow()
                await handleCreateSuccess(uploaded.id)
            }
        } catch (error) {
            const message = getErrorMessage(error, '提交失败，请稍后重试')
            metaSaveError.value = uploadedPictureId.value ? message : ''
            uni.showToast({
                title: message,
                icon: 'none'
            })
        } finally {
            submitting.value = false
        }
    })
}

function hasDraftContent() {
    return Boolean(
        form.filePath || form.name.trim() || form.introduction.trim() || form.category.trim() || form.tags.length > 0
    )
}

function getErrorMessage(error: unknown, fallback: string) {
    if (error instanceof Error && error.message) return error.message
    return fallback
}

onShow(() => {
    if (!categories.value.length && !categoryLoading.value) {
        void loadTagCategory()
    }
})

onUnload(() => {
    if (!submitting.value || !hasDraftContent()) return

    uni.showToast({
        title: '你还有未完成的上传',
        icon: 'none'
    })
})
</script>

<style lang="scss" scoped>
@import './create';
</style>
