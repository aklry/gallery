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
                <view class="stat-item" hover-class="stat-item--hover" @tap="handleActionTabChange('views')">
                    <text class="stat-value">{{ actionStats.viewCount }}</text>
                    <text class="stat-label">浏览足迹</text>
                </view>
                <view class="stat-divider"></view>
                <view class="stat-item" hover-class="stat-item--hover" @tap="handlePointDetailTap">
                    <text class="stat-value">{{ signInStatus.balance }}</text>
                    <text class="stat-label">积分</text>
                </view>
            </view>
        </view>

        <!-- 签到卡片 -->
        <view v-if="isLoggedIn" class="signin-card" @tap="showCalendarPopup = true">
            <view class="signin-card__header">
                <view class="signin-card__left">
                    <view class="signin-card__icon-wrap">
                        <image class="signin-card__coin-icon" src="/static/points-coin.svg" mode="aspectFit" />
                    </view>
                    <view class="signin-card__info">
                        <text class="signin-card__title">每日签到</text>
                        <text class="signin-card__desc">
                            {{ signInStatus.signedIn ? '今日已签到，明天再来~' : '签到获取积分，积分可兑换 AI 功能' }}
                        </text>
                    </view>
                </view>
                <view
                    class="signin-card__btn"
                    :class="{ 'signin-card__btn--done': signInStatus.signedIn }"
                    @tap.stop="handleSignIn"
                >
                    <text class="signin-card__btn-text">{{ signInStatus.signedIn ? '已签到' : '签到' }}</text>
                </view>
            </view>
        </view>

        <!-- 功能菜单区 -->
        <view class="menu-group">
            <view v-if="isLoggedIn" class="menu-item" hover-class="menu-item--hover" @tap="handleMyPicturesTap">
                <view class="menu-icon-wrapper bg-rose">
                    <image class="menu-icon" :src="publishedIcon" />
                </view>
                <text class="menu-text">我的发布</text>
                <view class="menu-right">
                    <text class="menu-version">{{ actionStats.publishedCount }} 张</text>
                    <image class="menu-arrow" :src="arrowIcon" />
                </view>
            </view>
            <view class="menu-item" hover-class="menu-item--hover" @tap="navigateToUserAgreement">
                <view class="menu-icon-wrapper bg-green">
                    <image class="menu-icon" :src="fileTextIcon" />
                </view>
                <text class="menu-text">用户服务协议</text>
                <image class="menu-arrow" :src="arrowIcon" />
            </view>
            <view class="menu-item" hover-class="menu-item--hover" @tap="navigateToPrivacyPolicy">
                <view class="menu-icon-wrapper bg-blue">
                    <image class="menu-icon" :src="shieldIcon" />
                </view>
                <text class="menu-text">隐私权政策</text>
                <image class="menu-arrow" :src="arrowIcon" />
            </view>
            <view class="menu-item" hover-class="menu-item--hover" @tap="navigateToAbout">
                <view class="menu-icon-wrapper bg-violet">
                    <image class="menu-icon" :src="infoIcon" />
                </view>
                <text class="menu-text">关于图库</text>
                <view class="menu-right">
                    <text v-if="versionLabel" class="menu-version">{{ versionLabel }}</text>
                    <image class="menu-arrow" :src="arrowIcon" />
                </view>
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
        <SignInCalendarPopup v-model="showCalendarPopup" :balance="signInStatus.balance" :signed-dates="signedDates" />

        <PolicyConsentModal ref="consentModalRef" />
        <app-tabbar :current="3" />
    </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { listMyPictures, listPictures } from '@/api/picture'
import { editUser, getLoginUser, logout, uploadUserAvatarFromSource } from '@/api/user'
import { getPointsBalance, signIn as signInApi, getSignInCalendar } from '@/api/point'
import type { UserInfo } from '@/api/types'
import { AUTH_EXPIRED_EVENT } from '@/constants/api'
import { clearStoredCookie, RequestError } from '@/services/request'
import { loginWithWechat } from '@/services/auth/wechat-login'
import { readBrowseHistory } from '@/services/browse-history'
import { buildActionListUrl, type ActionTabKey } from './action-list'
import { MY_PICTURES_PAGE_PATH } from './my-pictures'
import { POINT_DETAIL_PAGE_PATH } from './point-detail'
import PolicyConsentModal from '@/components/policy-consent-modal.vue'
import SignInCalendarPopup from './components/sign-in-calendar-popup.vue'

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

const fileTextIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>`
const publishedIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#F43F5E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path></svg>`
const shieldIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`
const infoIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`
const arrowIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#D1D5DB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>`
const cameraIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>`

const defaultAvatar = buildDataUri(defaultAvatarSvg)
const fileTextIcon = buildDataUri(fileTextIconSvg)
const publishedIcon = buildDataUri(publishedIconSvg)
const shieldIcon = buildDataUri(shieldIconSvg)
const infoIcon = buildDataUri(infoIconSvg)
const arrowIcon = buildDataUri(arrowIconSvg)
const cameraIcon = buildDataUri(cameraIconSvg)

function getVersionLabel() {
    const miniProgram = uni.getAccountInfoSync?.()?.miniProgram
    if (!miniProgram) return ''
    if (miniProgram.envVersion === 'develop') return '开发版'
    if (miniProgram.envVersion === 'trial') return '体验版'
    if (miniProgram.version) return `v${miniProgram.version}`
    return miniProgram.envVersion === 'release' ? '正式版' : ''
}

const versionLabel = getVersionLabel()

const loginUser = ref<UserInfo | null>(null)
const userLoading = ref(false)
const loginLoading = ref(false)
const logoutLoading = ref(false)
const profileCompletionLoading = ref(false)
const wechatNickname = ref('')
const wechatAvatar = ref('')
const actionStats = reactive({
    publishedCount: 0,
    likeCount: 0,
    collectionCount: 0,
    viewCount: 0,
    loading: false
})

const signInStatus = reactive({
    signedIn: false,
    balance: 0
})
const signInLoading = ref(false)
const consentModalRef = ref<InstanceType<typeof PolicyConsentModal> | null>(null)
const showCalendarPopup = ref(false)
const signedDates = ref<string[]>([])

const currentMonthStr = computed(() => {
    const d = new Date()
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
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
    actionStats.publishedCount = 0
    actionStats.likeCount = 0
    actionStats.collectionCount = 0
    actionStats.viewCount = 0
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
    signInStatus.signedIn = false
    signInStatus.balance = 0
    signInLoading.value = false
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
        actionStats.viewCount = readBrowseHistory().length
        const [publishedPage, likePage, collectionPage] = await Promise.all([
            listMyPictures({
                current: '1',
                pageSize: '1'
            }),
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
        actionStats.publishedCount = Number(publishedPage.total || 0)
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

async function fetchSignInCalendar() {
    if (!isLoggedIn.value) return
    const { year, month } = currentMonthStr.value
    try {
        const res = await getSignInCalendar(year, month)
        signedDates.value = res || []
    } catch (e) {
        console.error(e)
    }
}

async function fetchSignInStatus() {
    if (!isLoggedIn.value) {
        signInStatus.signedIn = false
        signInStatus.balance = 0
        signedDates.value = []
        return
    }

    try {
        const result = await getPointsBalance()
        signInStatus.signedIn = result.hasSignedIn
        signInStatus.balance = result.balance
        await fetchSignInCalendar()
    } catch {
        signInStatus.signedIn = false
    }
}

async function handleSignIn() {
    if (signInLoading.value || signInStatus.signedIn) return

    const ready = await ensureLoggedInForActions()
    if (!ready) return

    signInLoading.value = true
    try {
        const result = await signInApi()
        signInStatus.signedIn = true
        signInStatus.balance += result.points
        await fetchSignInCalendar()
        uni.vibrateShort()
        uni.showToast({
            title: result.message || `签到成功 +${result.points} 积分`,
            icon: 'success'
        })
    } catch (error) {
        if (error instanceof RequestError) return
        uni.showToast({
            title: error instanceof Error ? error.message : '签到失败，请稍后重试',
            icon: 'none'
        })
    } finally {
        signInLoading.value = false
    }
}

async function handleActionTabChange(tab: ActionTabKey) {
    const ready = await ensureLoggedInForActions()
    if (!ready) return

    uni.navigateTo({
        url: buildActionListUrl(tab)
    })
}

async function handlePointDetailTap() {
    const ready = await ensureLoggedInForActions()
    if (!ready) return

    uni.navigateTo({
        url: POINT_DETAIL_PAGE_PATH
    })
}

async function handleMyPicturesTap() {
    const ready = await ensureLoggedInForActions()
    if (!ready) return

    uni.navigateTo({
        url: MY_PICTURES_PAGE_PATH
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

    const consented = await consentModalRef.value?.requestConsent()
    if (!consented) return

    loginLoading.value = true
    try {
        loginUser.value = await loginWithWechat()
        resetActionData()
        await Promise.all([refreshActionData(), fetchSignInStatus()])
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

function navigateToUserAgreement() {
    uni.navigateTo({ url: '/pages/policy/user-agreement' })
}

function navigateToPrivacyPolicy() {
    uni.navigateTo({ url: '/pages/policy/privacy-policy' })
}

function navigateToAbout() {
    uni.navigateTo({ url: '/pages/about/index' })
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
                void handleLogout()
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
    await Promise.all([refreshActionData(), fetchSignInStatus()])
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
