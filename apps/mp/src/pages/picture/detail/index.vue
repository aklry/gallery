<template>
    <view class="page">
        <!-- 加载状态 -->
        <view v-if="loading && !picture" class="loading-container">
            <view class="loading-spinner">
                <view class="spinner-dot"></view>
                <view class="spinner-dot"></view>
                <view class="spinner-dot"></view>
            </view>
            <text class="loading-text">发现美的瞬间...</text>
        </view>

        <!-- 错误状态 -->
        <view v-else-if="error" class="error-container">
            <image class="error-icon" :src="errorIcon" />
            <text class="error-text">{{ error }}</text>
            <button class="retry-btn" hover-class="retry-btn--hover" @tap="fetchDetail">重新加载</button>
        </view>

        <!-- 需登录状态 -->
        <view v-else-if="isLoginRequired" class="login-prompt-container fade-in-up">
            <view class="login-prompt-card glass-effect">
                <view class="lock-icon-wrap">
                    <image class="lock-icon" :src="eyeIcon" />
                </view>
                <text class="prompt-title">探索更多精彩</text>
                <text class="prompt-desc">登录后即可查看高清大图、作者信息，并体验收藏与点赞功能</text>
                <button class="primary-btn login-btn" @tap="handleManualLogin">一键安全登录</button>
            </view>
        </view>

        <!-- 内容区域 -->
        <div v-else-if="picture" class="detail-content">
            <!-- 图片区域 -->
            <view class="image-wrapper">
                <image
                    class="main-image"
                    :src="picture.url"
                    mode="widthFix"
                    :lazy-load="true"
                    @tap="handlePreviewImage"
                    @load="onImageLoad"
                />
                <view v-if="imageLoading" class="image-placeholder">
                    <view class="placeholder-shimmer"></view>
                </view>
                <view class="image-glass-overlay" @tap="handlePreviewImage">
                    <view class="preview-hint">
                        <image class="preview-icon" :src="previewIcon" />
                        <text class="preview-text">全屏欣赏</text>
                    </view>
                </view>
            </view>

            <!-- 主信息卡片 -->
            <view class="info-card glass-effect fade-in-up">
                <view class="title-header">
                    <text class="picture-title">{{ picture.name || '未命名作品' }}</text>
                    <view v-if="picture.category" class="category-badge">
                        {{ picture.category }}
                    </view>
                </view>
                <text v-if="picture.introduction" class="picture-desc">
                    {{ picture.introduction }}
                </text>

                <view v-if="picture.tags?.length" class="tags-group">
                    <view v-for="(tag, index) in picture.tags" :key="index" class="tag-chip">
                        <text class="tag-hash">#</text> {{ tag }}
                    </view>
                </view>
            </view>

            <!-- 作者信息卡片 -->
            <view v-if="picture.user" class="author-card glass-effect fade-in-up" style="animation-delay: 0.1s">
                <text class="section-title">创作者</text>
                <view class="author-info">
                    <image class="author-avatar" :src="picture.user.userAvatar || defaultAvatar" mode="aspectFill" />
                    <view class="author-meta">
                        <text class="author-name">{{ picture.user.userName || '匿名艺术家' }}</text>
                        <text class="author-time">发布于 {{ formatTime(picture.createTime) }}</text>
                    </view>
                </view>
            </view>

            <!-- 详细属性卡片 -->
            <view class="attributes-card glass-effect fade-in-up" style="animation-delay: 0.2s">
                <text class="section-title">作品信息</text>
                <view class="attr-grid">
                    <view class="attr-item">
                        <view class="icon-wrap color-green"><image class="attr-icon" :src="sizeIcon" /></view>
                        <view class="attr-text">
                            <text class="attr-label">分辨率</text>
                            <text class="attr-value"
                                >{{ picture.picWidth || picture.width || 0 }} ×
                                {{ picture.picHeight || picture.height || 0 }}</text
                            >
                        </view>
                    </view>
                    <view class="attr-item">
                        <view class="icon-wrap color-bl ue"><image class="attr-icon" :src="formatIcon" /></view>

                        <view class="attr-text">
                            <text class="attr-label">格式</text>
                            <text class="attr-value">{{
                                (picture.picFormat || picture.format || '未知').toUpperCase()
                            }}</text>
                        </view>
                    </view>
                    <view class="attr-item">
                        <view class="icon-wrap color-yellow"><image class="attr-icon" :src="fileIcon" /></view>
                        <view class="attr-text">
                            <text class="attr-label">大小</text>
                            <text class="attr-value">{{ formatFileSize(picture.picSize || picture.fileSize) }}</text>
                        </view>
                    </view>

                    <view class="attr-item">
                        <view class="icon-wrap color-purple"><image class="attr-icon" :src="ratioIcon" /></view>
                        <view class="attr-text">
                            <text class="attr-label">比例</text>
                            <text class="attr-value">{{
                                calculateRatio(picture.picWidth || picture.width, picture.picHeight || picture.height)
                            }}</text>
                        </view>
                    </view>
                </view>
            </view>

            <view v-if="commentsEnabled" id="comments" class="comments-card glass-effect">
                <text class="section-title">评论{{ comments.count === null ? '' : ' · ' + comments.count }}</text>
                <view id="comment-editor" class="comment-editor">
                    <view v-if="comments.replyTo" class="reply-target">
                        <text>回复 {{ comments.replyTo.userName || '图库用户' }}</text>
                        <button :disabled="comments.saving" @tap="comments.replyTo = null">取消回复</button>
                    </view>
                    <textarea
                        v-model="comments.draft"
                        :focus="comments.inputFocused"
                        :disabled="comments.saving"
                        :maxlength="300"
                        :placeholder="comments.replyTo ? '写下你的回复…' : '写下你的评论…'"
                        @blur="comments.inputFocused = false"
                    />
                    <button
                        class="comment-send"
                        :disabled="comments.busy || !comments.draft.trim()"
                        :loading="comments.saving"
                        @tap="comments.submit()"
                    >
                        {{ comments.replyTo ? '发布回复' : '发布评论' }}
                    </button>
                </view>
                <view v-if="comments.error" class="comment-status">
                    <text>{{ comments.error }}</text>
                    <button class="comment-link" @tap="comments.retry()">重试</button>
                </view>
                <text v-else-if="comments.loading" class="comment-status">正在加载评论…</text>
                <text v-else-if="!commentRows.length" class="comment-status">还没有评论</text>
                <view
                    v-for="item in commentRows"
                    :id="'comment-' + item.id"
                    :key="item.id"
                    class="comment-row"
                    :class="{ 'comment-reply': item.parentId, 'comment-highlight': comments.highlighted === item.id }"
                >
                    <view class="comment-byline">
                        <text class="comment-name">{{ item.userName || '图库用户' }}</text>
                        <text v-if="item.userId === picture.user?.id" class="comment-author">作者</text>
                        <text class="comment-time">{{ formatTime(item.createTime) }}</text>
                    </view>
                    <text class="comment-body">{{ item.content }}</text>
                    <view class="comment-actions">
                        <button v-if="isOwner && !item.parentId" @tap="comments.startReply(item)">回复</button>
                        <button @tap="comments.moderate(item, item.userId === loginUser?.id)">
                            {{ item.userId === loginUser?.id ? '删除' : '举报' }}
                        </button>
                    </view>
                </view>
                <view v-if="comments.pages > 1" class="comment-pager">
                    <button
                        :disabled="comments.busy || comments.current <= 1"
                        @tap="comments.load(comments.current - 1, undefined, true)"
                    >
                        上一页
                    </button>
                    <text>{{ comments.current }} / {{ comments.pages }}</text>
                    <button
                        :disabled="comments.busy || comments.current >= comments.pages"
                        @tap="comments.load(comments.current + 1, undefined, true)"
                    >
                        下一页
                    </button>
                </view>
            </view>
            <!-- 底部悬浮操作栏 -->
            <view class="floating-action-bar">
                <view class="bar-content glass-effect">
                    <template v-if="!isOwner">
                        <button
                            class="action-btn"
                            :class="{ 'is-active': picture.isLike }"
                            hover-class="action-btn--hover"
                            :loading="likeLoading"
                            @tap="handleLike"
                        >
                            <view class="action-icon-wrap" :class="{ 'bg-red': picture.isLike }">
                                <image class="action-icon" :src="picture.isLike ? heartFilledIcon : heartIcon" />
                            </view>
                            <text class="action-text" :class="{ 'text-red': picture.isLike }">{{
                                formatCount(picture.likeNumber) || '点赞'
                            }}</text>
                        </button>
                        <button
                            class="action-btn"
                            :class="{ 'is-active': picture.isCollect }"
                            hover-class="action-btn--hover"
                            :loading="favoriteLoading"
                            @tap="handleFavorite"
                        >
                            <view class="action-icon-wrap" :class="{ 'bg-green': picture.isCollect }">
                                <image
                                    class="action-icon"
                                    :src="picture.isCollect ? bookmarkFilledIcon : bookmarkIcon"
                                />
                            </view>
                            <text class="action-text" :class="{ 'text-green': picture.isCollect }">{{
                                formatCount(picture.collectionNumber) || '收藏'
                            }}</text>
                        </button>
                    </template>
                    <button
                        v-if="commentsEnabled"
                        class="action-btn"
                        hover-class="action-btn--hover"
                        @tap="scrollToComments()"
                    >
                        <view class="action-icon-wrap"><image class="action-icon" :src="commentIcon" /></view>
                        <text class="action-text">{{
                            comments.count ? '评论 ' + formatCount(comments.count) : '评论'
                        }}</text>
                    </button>
                    <button class="action-btn" hover-class="action-btn--hover" open-type="share">
                        <view class="action-icon-wrap bg-blue">
                            <image class="action-icon" :src="shareIcon" />
                        </view>
                        <text class="action-text text-blue">分享</text>
                    </button>
                    <button
                        class="primary-btn"
                        hover-class="primary-btn--hover"
                        :loading="downloadLoading"
                        @tap="handleDownload"
                    >
                        <image class="btn-icon" :src="downloadIcon" />
                        <text class="btn-text">免费下载</text>
                    </button>
                </view>
            </view>
        </div>
    </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad, onShareAppMessage } from '@dcloudio/uni-app'
import { scrollToComments, usePictureComments } from './use-picture-comments'
import { getPictureDetail } from '@/api/picture'
import { likePicture, favoritePicture, recordPictureDownload, recordPictureView } from '@/api/interaction'
import type { PictureDetail, UserActionStatus, UserInfo } from '@/api/types'
import { getLoginUser } from '@/api/user'
import { loginWithWechat } from '@/services/auth/wechat-login'
import { saveBrowseHistoryItem } from '@/services/browse-history'
import { buildPictureShareMessage, recordPictureViewForDetail } from './index'

// SVG 图标
function buildDataUri(svg: string) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const heartSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`
const heartFilledSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#ef4444" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`
const bookmarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`
const bookmarkFilledSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#10b981" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`
const shareSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>`
const downloadSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`
const eyeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`
const previewSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"></path><path d="M10 14L21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path></svg>`
const sizeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect></svg>`
const formatSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>`
const fileSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>`
const ratioSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"></rect><polyline points="17 2 12 7 7 2"></polyline></svg>`
const defaultAvatarSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#ECFDF5"/><circle cx="60" cy="45" r="22" fill="#10B981"/><path d="M25 105 C 25 75, 95 75, 95 105" fill="#10B981" stroke="#10B981" stroke-width="4" stroke-linecap="round"/></svg>`
const errorSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`

const commentIcon = buildDataUri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="2" stroke-linejoin="round"><path d="M21 11a8 8 0 0 1-8 8H9l-5 3v-6a8 8 0 1 1 17-5z"/></svg>'
)
const heartIcon = buildDataUri(heartSvg)
const heartFilledIcon = buildDataUri(heartFilledSvg)
const bookmarkIcon = buildDataUri(bookmarkSvg)
const bookmarkFilledIcon = buildDataUri(bookmarkFilledSvg)
const shareIcon = buildDataUri(shareSvg)
const downloadIcon = buildDataUri(downloadSvg)
const eyeIcon = buildDataUri(eyeSvg)
const previewIcon = buildDataUri(previewSvg)
const sizeIcon = buildDataUri(sizeSvg)
const formatIcon = buildDataUri(formatSvg)
const fileIcon = buildDataUri(fileSvg)
const ratioIcon = buildDataUri(ratioSvg)
const defaultAvatar = buildDataUri(defaultAvatarSvg)
const errorIcon = buildDataUri(errorSvg)

// 状态
const picture = ref<PictureDetail | null>(null)
const loading = ref(true)
const error = ref('')
const isLoginRequired = ref(false)
const imageLoading = ref(true)
const likeLoading = ref(false)
const favoriteLoading = ref(false)
const downloadLoading = ref(false)
const pictureId = ref('')
const loginUser = ref<UserInfo | null>(null)

const initialCommentId = ref('')
const comments = reactive(usePictureComments(pictureId, ensureLoggedIn))
const commentsEnabled = computed(() => picture.value?.reviewStatus === 1 && !picture.value.spaceId)
const commentRows = computed(() => comments.threads.flatMap(root => [root, ...(root.replies || [])]))

const isOwner = computed(() => {
    return Boolean(loginUser.value?.id && picture.value?.user?.id && loginUser.value.id === picture.value.user.id)
})

// 获取详情
async function fetchDetail() {
    if (!pictureId.value) return

    loading.value = true
    error.value = ''
    isLoginRequired.value = false

    try {
        const [detail, user] = await Promise.allSettled([getPictureDetail(pictureId.value), getLoginUser()])
        if (user.status === 'fulfilled') loginUser.value = user.value
        if (detail.status === 'rejected') throw detail.reason
        picture.value = detail.value
        if (commentsEnabled.value) void comments.load(1, initialCommentId.value || undefined)
        saveBrowseHistoryItem(picture.value)
        void recordPictureViewForDetail(picture.value, recordPictureView)
    } catch (err: any) {
        if (err?.code === 40100 || err?.message?.includes('未登录')) {
            isLoginRequired.value = true
            return
        }
        error.value = err.message || '加载失败，请重试'
    } finally {
        loading.value = false
    }
}

// 手动触发登录
async function handleManualLogin() {
    const loggedIn = await ensureLoggedIn()
    if (loggedIn) {
        fetchDetail()
    }
}

// 图片加载完成
function onImageLoad() {
    imageLoading.value = false
}

// 预览大图
function handlePreviewImage() {
    if (!picture.value?.url) return
    uni.previewImage({
        urls: [picture.value.url],
        current: picture.value.url
    })
}

// 确保已登录
async function ensureLoggedIn() {
    try {
        loginUser.value = await getLoginUser()
        return true
    } catch {
        try {
            loginUser.value = await loginWithWechat()
            return true
        } catch {
            uni.showToast({ title: '请先登录', icon: 'none' })
            return false
        }
    }
}

// 点赞
async function handleLike() {
    if (!picture.value || likeLoading.value) return

    const loggedIn = await ensureLoggedIn()
    if (!loggedIn) return

    const prevLike = picture.value.isLike
    const prevCount = picture.value.likeNumber || 0

    // 乐观更新
    picture.value.isLike = !prevLike
    picture.value.likeNumber = prevLike ? prevCount - 1 : prevCount + 1

    likeLoading.value = true
    try {
        await likePicture({
            pictureId: picture.value.id,
            status: (prevLike ? 'CANCELLED' : 'ACTIVE') as UserActionStatus
        })
    } catch {
        // 回滚
        picture.value.isLike = prevLike
        picture.value.likeNumber = prevCount
        uni.showToast({ title: '操作失败', icon: 'none' })
    } finally {
        likeLoading.value = false
    }
}

// 收藏
async function handleFavorite() {
    if (!picture.value || favoriteLoading.value) return

    const loggedIn = await ensureLoggedIn()
    if (!loggedIn) return

    const prevCollect = picture.value.isCollect
    const prevCount = picture.value.collectionNumber || 0

    // 乐观更新
    picture.value.isCollect = !prevCollect
    picture.value.collectionNumber = prevCollect ? prevCount - 1 : prevCount + 1

    favoriteLoading.value = true
    try {
        await favoritePicture({
            pictureId: picture.value.id,
            status: (prevCollect ? 'CANCELLED' : 'ACTIVE') as UserActionStatus
        })
    } catch {
        // 回滚
        picture.value.isCollect = prevCollect
        picture.value.collectionNumber = prevCount
        uni.showToast({ title: '操作失败', icon: 'none' })
    } finally {
        favoriteLoading.value = false
    }
}

// 下载
async function handleDownload() {
    if (!picture.value || downloadLoading.value) return

    const loggedIn = await ensureLoggedIn()
    if (!loggedIn) return

    downloadLoading.value = true
    try {
        // 下载图片
        const downloadRes = await new Promise<UniApp.DownloadSuccessData>((resolve, reject) => {
            uni.downloadFile({
                url: picture.value!.url,
                success: resolve,
                fail: reject
            })
        })

        if (downloadRes.statusCode !== 200) {
            throw new Error('下载失败')
        }

        // 保存到相册
        await new Promise<void>((resolve, reject) => {
            uni.saveImageToPhotosAlbum({
                filePath: downloadRes.tempFilePath,
                success: () => resolve(),
                fail: err => reject(err)
            })
        })

        // 记录下载
        await recordPictureDownload(picture.value.id)

        // 更新下载数
        picture.value.downloadNumber = (picture.value.downloadNumber || 0) + 1

        uni.showToast({ title: '已保存到相册', icon: 'success' })
    } catch (err: any) {
        if (err.errMsg?.includes('auth deny') || err.errMsg?.includes('authorize')) {
            uni.showModal({
                title: '需要授权',
                content: '请允许保存图片到相册',
                confirmText: '去设置',
                success: res => {
                    if (res.confirm) {
                        uni.openSetting()
                    }
                }
            })
        } else {
            uni.showToast({ title: '保存失败', icon: 'none' })
        }
    } finally {
        downloadLoading.value = false
    }
}

// 格式化文件大小
function formatFileSize(size?: number | string) {
    if (!size) return '未知'
    const num = typeof size === 'string' ? parseInt(size) : size
    if (num < 1024) return `${num} B`
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
    return `${(num / (1024 * 1024)).toFixed(1)} MB`
}

// 格式化数字
function formatCount(count?: number) {
    if (!count) return ''
    if (count < 10000) return count.toString()
    return `${(count / 10000).toFixed(1)}万`
}

// 计算比例
function calculateRatio(width?: number, height?: number) {
    if (!width || !height) return '未知'
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
    const divisor = gcd(width, height)
    const w = width / divisor
    const h = height / divisor
    if (w > 20 || h > 20) return `${(width / height).toFixed(2)}:1`
    return `${w}:${h}`
}

// 格式化时间
function formatTime(time?: string) {
    if (!time) return ''
    const date = new Date(time)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))

    if (days === 0) return '今天'
    if (days === 1) return '昨天'
    if (days < 7) return `${days}天前`
    if (days < 30) return `${Math.floor(days / 7)}周前`
    if (days < 365) return `${Math.floor(days / 30)}个月前`
    return `${Math.floor(days / 365)}年前`
}

// 页面加载
onLoad(options => {
    initialCommentId.value = String(options?.commentId || '')
    pictureId.value = options?.id || ''
    if (pictureId.value) {
        fetchDetail()
    } else {
        loading.value = false
        error.value = '图片ID不存在'
    }
})

onShareAppMessage(() => buildPictureShareMessage(picture.value, pictureId.value))
</script>

<style lang="scss" scoped>
@import 'index';
</style>
