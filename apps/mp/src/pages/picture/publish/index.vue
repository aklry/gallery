<template>
    <view>
        <view class="publish-page">
            <view v-if="completed" class="form-card success-card">
                <text class="form-title">图片已提交</text>
                <text class="form-hint">审核通过后，图片会在公开图库展示。</text>
                <button class="primary-button" @tap="openMyPictures">查看我的发布</button>
                <button class="secondary-button" @tap="resetDraft">继续发布</button>
            </view>
            <template v-else>
                <view class="publish-heading">
                    <text class="form-title">投稿到公开图库</text>
                    <text class="form-hint">{{
                        filePath ? '添加标题和分类后提交审核。' : '选择一张照片，审核通过后公开展示。'
                    }}</text>
                </view>
                <view v-if="filePath" class="preview">
                    <image class="preview-image" :src="filePath" mode="aspectFit" @tap="previewPhoto" />
                    <button class="replace-button" :disabled="busy" @tap="choosePhoto">更换图片</button>
                </view>
                <button v-else class="file-button" :disabled="busy" @tap="choosePhoto">
                    <text class="upload-plus">＋</text>
                    <text>从手机相册选择</text>
                    <text class="form-hint">JPG、PNG 或 WebP，最大 10 MB</text>
                </button>
                <view class="form-card">
                    <view class="field">
                        <text class="field-label">标题</text>
                        <input
                            v-model="name"
                            class="field-input"
                            maxlength="80"
                            placeholder="输入图片标题"
                            :disabled="busy"
                        />
                    </view>
                    <view class="field">
                        <text class="field-label">分类</text>
                        <picker
                            :range="categoryOptions"
                            :value="categoryIndex"
                            :disabled="busy"
                            @change="chooseCategory"
                        >
                            <view class="field-input category-input">
                                <text :class="{ 'form-hint': !category }">{{ category || '请选择分类' }}</text>
                                <text aria-hidden="true">›</text>
                            </view>
                        </picker>
                    </view>
                    <view class="field">
                        <text class="field-label">简介 <text class="form-hint">选填</text></text>
                        <textarea
                            v-model="introduction"
                            class="field-input description"
                            maxlength="256"
                            placeholder="介绍这张照片"
                            :disabled="busy"
                        />
                    </view>
                    <view class="field">
                        <text class="field-label">标签 <text class="form-hint">选填</text></text>
                        <input
                            v-model="tags"
                            class="field-input"
                            maxlength="160"
                            placeholder="多个标签用逗号分隔"
                            :disabled="busy"
                        />
                    </view>
                </view>
                <text v-if="error" class="form-error">{{ error }}</text>
                <button
                    class="primary-button"
                    :disabled="busy || picking || !filePath || !name.trim() || !category"
                    @tap="submit"
                >
                    {{ busy ? '正在提交…' : '提交审核' }}
                </button>
            </template>
        </view>
        <PolicyConsentModal ref="consent" />
        <app-tabbar :current="2" />
    </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { getPictureTagCategory, publishPicture } from '@/api/picture'
import { getLoginUser } from '@/api/user'
import AppTabbar from '@/components/app-tabbar.vue'
import PolicyConsentModal from '@/components/policy-consent-modal.vue'
import { API_NOT_LOGIN_CODE } from '@/constants/api'
import { loginWithWechat } from '@/services/auth/wechat-login'
import { RequestError } from '@/services/request'

const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const filePath = ref('')
const submissionKey = ref('')
const name = ref('')
const category = ref('')
const introduction = ref('')
const tags = ref('')
const categoryOptions = ref(['其他'])
const categoryIndex = computed(() => Math.max(0, categoryOptions.value.indexOf(category.value)))
const error = ref('')
const picking = ref(false)
const busy = ref(false)
const completed = ref(false)
const consent = ref<InstanceType<typeof PolicyConsentModal> | null>(null)

onLoad(async () => {
    try {
        const { categoryList } = await getPictureTagCategory(false)
        categoryOptions.value = [...new Set([...categoryList, '其他'])]
    } catch {
        // The fallback category remains selectable when the network is unavailable.
    }
})

async function choosePhoto() {
    if (busy.value || picking.value) return
    picking.value = true
    error.value = ''
    try {
        const result = await uni.chooseImage({ count: 1, sourceType: ['album'], sizeType: ['original'] })
        const { tempFilePaths, tempFiles } = result
        if (!Array.isArray(tempFilePaths) || !tempFilePaths[0]) return
        const file = Array.isArray(tempFiles) ? tempFiles[0] : tempFiles
        if (file?.size > MAX_IMAGE_BYTES) {
            error.value = '图片超过 10 MB，请选择更小的图片'
            return
        }
        filePath.value = tempFilePaths[0]
        submissionKey.value = Date.now().toString(36) + Math.random().toString(36).slice(2).padEnd(16, '0')
    } catch (err) {
        if (!String((err as { errMsg?: string })?.errMsg).includes('cancel')) {
            error.value = '无法读取手机相册'
        }
    } finally {
        picking.value = false
    }
}

function chooseCategory(event: { detail: { value: number | string } }) {
    category.value = categoryOptions.value[Number(event.detail.value)] || ''
}

function previewPhoto() {
    uni.previewImage({ urls: [filePath.value] })
}

async function ensureLoggedIn() {
    try {
        await getLoginUser()
    } catch (err) {
        if (!(err instanceof RequestError) || err.code !== API_NOT_LOGIN_CODE) throw err
        if (!(await consent.value?.requestConsent())) return false
        await loginWithWechat()
    }
    return true
}

async function submit() {
    if (busy.value || picking.value || completed.value || !filePath.value || !name.value.trim() || !category.value)
        return
    busy.value = true
    error.value = ''
    try {
        if (!(await ensureLoggedIn())) return
        await publishPicture(filePath.value, {
            submissionKey: submissionKey.value,
            name: name.value.trim(),
            category: category.value,
            introduction: introduction.value.trim(),
            tags: tags.value.trim()
        })
        completed.value = true
        uni.pageScrollTo({ scrollTop: 0, duration: 0 })
    } catch (err) {
        error.value =
            err instanceof RequestError && err.statusCode === 413
                ? '图片超过 10 MB，请选择更小的图片'
                : err instanceof Error
                  ? err.message
                  : '提交失败，请重试'
    } finally {
        busy.value = false
    }
}

function resetDraft() {
    filePath.value = ''
    submissionKey.value = ''
    name.value = ''
    category.value = ''
    introduction.value = ''
    tags.value = ''
    error.value = ''
    completed.value = false
}

function openMyPictures() {
    uni.navigateTo({ url: '/pages/user/my-pictures/index' })
}
</script>

<style scoped lang="scss" src="./index.scss"></style>
