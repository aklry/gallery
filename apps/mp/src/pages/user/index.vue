<template>
    <view class="page">
        <!-- 顶部用户信息卡片 -->
        <view class="profile-card" hover-class="profile-card--hover">
            <view class="profile-header">
                <image class="avatar" :src="displayAvatar" mode="aspectFill" />
                <view class="user-info">
                    <template v-if="isLoggedIn">
                        <view class="username-wrapper">
                            <text class="username">{{ displayName }}</text>
                            <view
                                v-if="showIncompleteBadge"
                                class="incomplete-badge"
                                @tap.stop="handleOpenProfileModal"
                            >
                                去完善资料
                            </view>
                        </view>
                        <text class="user-desc">{{ displayDesc }}</text>
                    </template>
                    <text v-else class="login-register-text" @tap.stop="handleSilentLogin">点击登录/注册</text>
                </view>
            </view>

            <!-- 数据统计 -->
            <view class="stats-container">
                <view class="stat-item" hover-class="stat-item--hover" @tap="handleActionTabChange('collections')">
                    <text class="stat-value">{{ actionStats.collectionCount }}</text>
                    <text class="stat-label">我的收藏</text>
                </view>
                <view class="stat-divider"></view>
                <view class="stat-item" hover-class="stat-item--hover" @tap="handleActionTabChange('likes')">
                    <text class="stat-value">{{ actionStats.likeCount }}</text>
                    <text class="stat-label">我的点赞</text>
                </view>
                <view class="stat-divider"></view>
                <view class="stat-item" hover-class="stat-item--hover">
                    <text class="stat-value">0</text>
                    <text class="stat-label">浏览足迹</text>
                </view>
            </view>
        </view>

        <!-- 功能菜单区 1 -->
        <view class="menu-group">
            <view class="menu-item" hover-class="menu-item--hover" @tap="handleActionTabChange('collections')">
                <view class="menu-icon-wrapper bg-green">
                    <image class="menu-icon" :src="bookmarkIcon" />
                </view>
                <text class="menu-text">我的收藏</text>
                <image class="menu-arrow" :src="arrowIcon" />
            </view>
            <view class="menu-item" hover-class="menu-item--hover" @tap="handleActionTabChange('likes')">
                <view class="menu-icon-wrapper bg-rose">
                    <image class="menu-icon" :src="heartIcon" />
                </view>
                <text class="menu-text">我的点赞</text>
                <image class="menu-arrow" :src="arrowIcon" />
            </view>
        </view>

        <!-- 功能菜单区 2 -->
        <view class="menu-group">
            <view class="menu-item" hover-class="menu-item--hover">
                <view class="menu-icon-wrapper bg-blue">
                    <image class="menu-icon" :src="clockIcon" />
                </view>
                <text class="menu-text">浏览历史</text>
                <image class="menu-arrow" :src="arrowIcon" />
            </view>
        </view>

        <!-- 功能菜单区 3 -->
        <view class="menu-group">
            <view class="menu-item" hover-class="menu-item--hover">
                <view class="menu-icon-wrapper bg-violet">
                    <image class="menu-icon" :src="infoIcon" />
                </view>
                <text class="menu-text">关于图库</text>
                <image class="menu-arrow" :src="arrowIcon" />
            </view>
            <view class="menu-item" hover-class="menu-item--hover">
                <view class="menu-icon-wrapper bg-gray">
                    <image class="menu-icon" :src="settingIcon" />
                </view>
                <text class="menu-text">系统设置</text>
                <image class="menu-arrow" :src="arrowIcon" />
            </view>
        </view>

        <!-- 退出登录按钮 -->
        <view v-if="isLoggedIn" class="logout-section">
            <button
                class="logout-btn"
                hover-class="logout-btn--hover"
                :loading="logoutLoading"
                :disabled="authActionLoading || userLoading"
                @tap="handleLogoutConfirm"
            >
                退出登录
            </button>
        </view>

        <!-- 资料补全弹窗 (现代模态框) -->
        <view v-if="showProfileCompletion" class="profile-modal-overlay">
            <view class="profile-modal-card">
                <view class="pm-header">
                    <text class="pm-title">完善个人信息</text>
                    <text class="pm-subtitle">获取更好体验，请完善您的头像与昵称</text>
                </view>

                <view class="pm-body">
                    <button class="pm-avatar-btn" open-type="chooseAvatar" @chooseavatar="handleChooseAvatar">
                        <image class="pm-avatar-img" :src="profileCompletionAvatar" mode="aspectFill" />
                        <view class="pm-avatar-edit">
                            <image class="camera-icon" :src="cameraIcon" />
                        </view>
                    </button>

                    <view class="pm-input-group">
                        <text class="pm-input-label">昵称</text>
                        <input
                            v-model="wechatNickname"
                            class="pm-nickname-input"
                            type="nickname"
                            maxlength="32"
                            placeholder="请输入微信昵称"
                            placeholder-class="pm-input-placeholder"
                        />
                    </view>
                </view>

                <view class="pm-footer">
                    <button class="pm-btn-cancel" @tap.stop="handleSkipProfile">暂不完善</button>
                    <button
                        class="pm-btn-confirm"
                        :loading="profileCompletionLoading"
                        :disabled="profileCompletionLoading || authActionLoading || userLoading"
                        @tap.stop="handleCompleteWechatProfile"
                    >
                        保存资料
                    </button>
                </view>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { listPictures } from '@/api/picture'
import { editUser, getLoginUser, logout, uploadUserAvatarFromSource } from '@/api/user'
import type { UserInfo } from '@/api/types'
import { AUTH_EXPIRED_EVENT } from '@/constants/api'
import { clearStoredCookie, RequestError } from '@/services/request'
import { loginWithWechat } from '@/services/auth/wechat-login'
import { buildActionListUrl, type ActionTabKey } from './action-list'

// 将 SVG 转换为 Data URI
function buildDataUri(svg: string) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

// 纯代码绘制的精美 SVG 图标
const defaultAvatarSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <rect width="120" height="120" fill="#ECFDF5"/>
    <circle cx="60" cy="45" r="22" fill="#10B981"/>
    <path d="M25 105 C 25 75, 95 75, 95 105" fill="#10B981" stroke="#10B981" stroke-width="4" stroke-linecap="round"/>
</svg>`

const bookmarkIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`

const heartIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#F43F5E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`

const clockIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`

const infoIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`

const settingIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6B7280" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`

const arrowIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#D1D5DB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>`
const cameraIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>`

const defaultAvatar = buildDataUri(defaultAvatarSvg)
const bookmarkIcon = buildDataUri(bookmarkIconSvg)
const heartIcon = buildDataUri(heartIconSvg)
const clockIcon = buildDataUri(clockIconSvg)
const infoIcon = buildDataUri(infoIconSvg)
const settingIcon = buildDataUri(settingIconSvg)
const arrowIcon = buildDataUri(arrowIconSvg)
const cameraIcon = buildDataUri(cameraIconSvg)

const loginUser = ref<UserInfo | null>(null)
const userLoading = ref(false)
const loginLoading = ref(false)
const logoutLoading = ref(false)
const profileCompletionLoading = ref(false)
const wechatNickname = ref('')
const wechatAvatar = ref('')
const actionStats = reactive({
    likeCount: 0,
    collectionCount: 0,
    loading: false
})

const isLoggedIn = computed(() => Boolean(loginUser.value?.id))
const displayAvatar = computed(() => wechatAvatar.value || loginUser.value?.userAvatar || defaultAvatar)
const displayName = computed(() => {
    return loginUser.value?.userName || loginUser.value?.userAccount || '微信用户'
})
const displayDesc = computed(() => '已登录，尽情收藏喜欢的图片')
const authActionLoading = computed(() => loginLoading.value || logoutLoading.value)
const hasCustomProfile = computed(() => {
    return Boolean(loginUser.value?.userAvatar) && !isGeneratedWechatName(loginUser.value?.userName)
})

const isProfileModalDismissed = ref(false)
const showProfileCompletion = computed(
    () => isLoggedIn.value && !hasCustomProfile.value && !isProfileModalDismissed.value
)
const showIncompleteBadge = computed(() => isLoggedIn.value && !hasCustomProfile.value && isProfileModalDismissed.value)
const profileCompletionAvatar = computed(() => wechatAvatar.value || loginUser.value?.userAvatar || defaultAvatar)

function handleSkipProfile() {
    isProfileModalDismissed.value = true
}

function handleOpenProfileModal() {
    isProfileModalDismissed.value = false
}

function resetActionData() {
    actionStats.likeCount = 0
    actionStats.collectionCount = 0
    actionStats.loading = false
}

function isGeneratedWechatName(name?: string) {
    const normalizedName = name?.trim()
    return !normalizedName || normalizedName === '微信用户' || /^Inker_\d+$/.test(normalizedName)
}

function clearLoginUser() {
    loginUser.value = null
    wechatNickname.value = ''
    wechatAvatar.value = ''
    resetActionData()
}

async function refreshLoginUser() {
    if (userLoading.value) return

    userLoading.value = true
    try {
        loginUser.value = await getLoginUser()
    } catch {
        clearLoginUser()
    } finally {
        userLoading.value = false
    }
}

async function ensureLoggedInForActions() {
    if (isLoggedIn.value) return true

    await handleSilentLogin()
    return isLoggedIn.value
}

async function fetchActionStats() {
    if (!isLoggedIn.value || actionStats.loading) return

    actionStats.loading = true
    try {
        const [likePage, collectionPage] = await Promise.all([
            listPictures({
                current: '1',
                pageSize: '1',
                queryMyLike: true
            }),
            listPictures({
                current: '1',
                pageSize: '1',
                queryMyCollection: true
            })
        ])
        actionStats.likeCount = Number(likePage.total || 0)
        actionStats.collectionCount = Number(collectionPage.total || 0)
    } catch (error) {
        showActionError(error, '获取个人数据失败')
    } finally {
        actionStats.loading = false
    }
}

async function refreshActionData() {
    if (!isLoggedIn.value) {
        resetActionData()
        return
    }

    await fetchActionStats()
}

async function handleActionTabChange(tab: ActionTabKey) {
    const ready = await ensureLoggedInForActions()
    if (!ready) return

    uni.navigateTo({
        url: buildActionListUrl(tab)
    })
}

interface ChooseAvatarEvent {
    detail?: {
        avatarUrl?: string
    }
}

function handleChooseAvatar(event: ChooseAvatarEvent) {
    wechatAvatar.value = event.detail?.avatarUrl || ''
}

async function handleSilentLogin() {
    if (authActionLoading.value || userLoading.value) return

    loginLoading.value = true
    try {
        loginUser.value = await loginWithWechat()
        resetActionData()
        await refreshActionData()
        uni.showToast({
            title: '登录成功',
            icon: 'success'
        })
    } catch (error) {
        showAuthError(error)
    } finally {
        loginLoading.value = false
    }
}

async function handleCompleteWechatProfile() {
    const user = loginUser.value
    if (!user?.id || profileCompletionLoading.value || authActionLoading.value || userLoading.value) return

    const userName = wechatNickname.value.trim()
    const shouldCompleteName = isGeneratedWechatName(user.userName)
    if (shouldCompleteName && !userName) {
        uni.showToast({
            title: '请补全头像和昵称',
            icon: 'none'
        })
        return
    }

    if (!wechatAvatar.value && !user.userAvatar) {
        uni.showToast({
            title: '请补全头像和昵称',
            icon: 'none'
        })
        return
    }

    profileCompletionLoading.value = true
    try {
        const nextAvatar = wechatAvatar.value
            ? (await uploadUserAvatarFromSource(wechatAvatar.value)).url
            : user.userAvatar
        const nextUserName = userName || user.userName
        await editUser({
            id: user.id,
            ...(nextUserName ? { userName: nextUserName } : {}),
            ...(nextAvatar ? { userAvatar: nextAvatar } : {})
        })
        loginUser.value = {
            ...user,
            ...(nextUserName ? { userName: nextUserName } : {}),
            ...(nextAvatar ? { userAvatar: nextAvatar } : {})
        }
        wechatNickname.value = ''
        wechatAvatar.value = ''
        uni.showToast({
            title: '资料已保存',
            icon: 'success'
        })
    } catch (error) {
        showAuthError(error)
    } finally {
        profileCompletionLoading.value = false
    }
}

async function handleLogout() {
    if (authActionLoading.value || userLoading.value) return

    logoutLoading.value = true
    try {
        await logout()
        clearStoredCookie()
        clearLoginUser()
        uni.showToast({
            title: '已退出登录',
            icon: 'none'
        })
    } catch (error) {
        showAuthError(error)
    } finally {
        logoutLoading.value = false
    }
}

function handleLogoutConfirm() {
    uni.showModal({
        title: '退出登录',
        content: '确定要退出登录吗？',
        confirmColor: '#ef4444',
        success: res => {
            if (res.confirm) {
                handleLogout()
            }
        }
    })
}

function showAuthError(error: unknown) {
    if (error instanceof RequestError) return

    uni.showToast({
        title: getErrorMessage(error),
        icon: 'none'
    })
}

function showActionError(error: unknown, fallbackMessage: string) {
    if (error instanceof RequestError) return

    uni.showToast({
        title: getErrorMessage(error, fallbackMessage),
        icon: 'none'
    })
}

function getErrorMessage(error: unknown, fallbackMessage = '微信登录失败，请稍后重试') {
    if (error instanceof Error && error.message) return error.message
    return fallbackMessage
}

function handleAuthExpired() {
    clearLoginUser()
}

async function refreshUserPage() {
    await refreshLoginUser()
    await refreshActionData()
}

onLoad(() => {
    uni.$on(AUTH_EXPIRED_EVENT, handleAuthExpired)
})

onShow(() => {
    void refreshUserPage()
})

onUnload(() => {
    uni.$off(AUTH_EXPIRED_EVENT, handleAuthExpired)
})
</script>

<style lang="scss" scoped>
@import 'index';
</style>
