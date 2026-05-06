<template>
    <view class="page">
        <view class="panel">
            <view class="panel__header">
                <view class="panel__title-wrap">
                    <text class="panel__title">消息中心</text>
                    <text class="panel__desc">查看图片审核结果与历史通知</text>
                </view>
                <view
                    class="panel__action"
                    :class="{ 'panel__action--disabled': !canReadAll }"
                    hover-class="panel__action--hover"
                    @tap="handleReadAll"
                >
                    全部已读
                </view>
            </view>

            <wd-tabs v-model="activeTab" custom-class="message-tabs" @change="handleTabChange">
                <wd-tab title="未读" name="unread" />
                <wd-tab title="历史" name="history" />
            </wd-tabs>
        </view>

        <view v-if="isLoginRequired" class="login-state">
            <view class="login-card">
                <view class="login-card__icon-wrapper">
                    <image class="login-card__icon" :src="bellIcon" />
                </view>
                <text class="login-card__title">登录后查看消息</text>
                <text class="login-card__desc">审核结果和系统通知会在登录后同步到你的账号</text>
                <button class="login-card__button" :loading="loginLoading" @tap="handleLogin">微信登录</button>
            </view>
        </view>

        <scroll-view
            v-else
            class="message-scroll"
            scroll-y
            refresher-enabled
            :refresher-triggered="refreshing"
            @refresherrefresh="handleRefresh"
            @scrolltolower="handleReachBottom"
        >
            <view v-if="currentState.loading && !currentState.initialized" class="state">
                <text class="state__title">正在加载消息...</text>
            </view>

            <view v-else-if="currentState.error && !currentState.initialized" class="state">
                <text class="state__title">加载失败</text>
                <text class="state__desc">{{ currentState.error }}</text>
                <view class="state__button" @tap="loadCurrentTab(true)">重新加载</view>
            </view>

            <view v-else-if="!currentState.list.length" class="state">
                <text class="state__title">{{ emptyCopy.title }}</text>
                <text class="state__desc">{{ emptyCopy.description }}</text>
            </view>

            <view v-else class="message-list">
                <view
                    v-for="item in currentState.list"
                    :key="item.id"
                    class="message-card"
                    :class="{ 'message-card--unread': activeTab === 'unread' }"
                    hover-class="message-card--hover"
                    @tap="handleMessageTap(item)"
                >
                    <view class="message-card__head">
                        <view class="message-card__tag">{{ getMessageTypeLabel(item.messageType) }}</view>
                        <text class="message-card__time">{{ formatMessageTime(item.createTime) }}</text>
                    </view>
                    <text class="message-card__title">{{ item.title || '系统消息' }}</text>
                    <text class="message-card__content">{{ item.content }}</text>
                </view>

                <view class="footer" hover-class="footer--hover" @tap="handleReachBottom">
                    {{ footerText }}
                </view>
            </view>
        </scroll-view>
    </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow, onUnload, onPullDownRefresh } from '@dcloudio/uni-app'
import { getHistoryMessages, getUnreadMessages, readAllMessages, readMessage } from '@/api/message'
import { getLoginUser } from '@/api/user'
import type { MessageItem, UserInfo } from '@/api/types'
import { AUTH_EXPIRED_EVENT, MESSAGE_CHANGED_EVENT } from '@/constants/api'
import { applyMessageReadSuccess, applyReadAllSuccess } from './core/state'
import { resolveMessageNavigation } from './core/navigation'
import { loginWithWechat } from '@/services/auth/wechat-login'
import { RequestError } from '@/services/request'
import {
    createMessageTabState,
    formatMessageTime,
    getMessageEmptyText,
    getMessageFooterText,
    getMessageTypeLabel,
    hasMessageMore,
    normalizeMessagePage,
    type MessageTabKey
} from './model'

function buildDataUri(svg: string) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
const bellIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`
const bellIcon = buildDataUri(bellIconSvg)

const activeTab = ref<MessageTabKey>('unread')
const tabs = reactive({
    unread: createMessageTabState(),
    history: createMessageTabState()
})
const loginUser = ref<UserInfo | null>(null)
const loginLoading = ref(false)
const refreshing = ref(false)
const readingIds = ref<Record<string, boolean>>({})
const readAllLoading = ref(false)

const currentState = computed(() => tabs[activeTab.value])
const isLoginRequired = computed(() => !loginUser.value?.id && !loginLoading.value)
const emptyCopy = computed(() => getMessageEmptyText(activeTab.value))
const footerText = computed(() => getMessageFooterText(currentState.value))
const canReadAll = computed(
    () => activeTab.value === 'unread' && tabs.unread.list.length > 0 && !readAllLoading.value && !isLoginRequired.value
)

async function refreshLoginUser() {
    try {
        loginUser.value = await getLoginUser()
    } catch {
        loginUser.value = null
    }
}

async function handleLogin() {
    if (loginLoading.value) return

    loginLoading.value = true
    try {
        loginUser.value = await loginWithWechat()
        uni.showToast({
            title: '登录成功',
            icon: 'success'
        })
        resetTabs()
        await loadCurrentTab(true)
        uni.$emit(MESSAGE_CHANGED_EVENT)
    } catch (error) {
        if (!(error instanceof RequestError)) {
            uni.showToast({
                title: getErrorMessage(error, '登录失败，请稍后重试'),
                icon: 'none'
            })
        }
    } finally {
        loginLoading.value = false
    }
}

function resetTabs() {
    tabs.unread = createMessageTabState()
    tabs.history = createMessageTabState()
}

async function fetchMessages(tab: MessageTabKey, reset = false) {
    if (!loginUser.value?.id) return

    const state = tabs[tab]
    if (state.loading) return
    if (!reset && state.initialized && !hasMessageMore(state)) return

    if (reset) {
        state.current = 1
    }

    state.loading = true
    state.error = ''

    try {
        const requestParams = {
            current: String(state.current),
            pageSize: String(state.pageSize)
        }
        const result =
            tab === 'unread' ? await getUnreadMessages(requestParams) : await getHistoryMessages(requestParams)
        const page = normalizeMessagePage(result)
        state.list = reset ? page.list : state.list.concat(page.list)
        state.total = page.total
        state.current += 1
        state.initialized = true
    } catch (error) {
        state.error = getErrorMessage(error, '消息加载失败，请稍后重试')
        if (state.initialized) {
            showToast(state.error)
        }
    } finally {
        state.loading = false
    }
}

async function loadCurrentTab(reset = false) {
    await fetchMessages(activeTab.value, reset)
}

async function handleTabChange({ name }: { name: MessageTabKey }) {
    if (activeTab.value === name) return

    activeTab.value = name
    if (!tabs[name].initialized) {
        await fetchMessages(name, true)
    }
}

async function handleRefresh() {
    refreshing.value = true
    try {
        await refreshLoginUser()
        if (loginUser.value?.id) {
            await loadCurrentTab(true)
        }
    } finally {
        refreshing.value = false
        uni.stopPullDownRefresh()
    }
}

async function handleReachBottom() {
    if (!loginUser.value?.id) return

    const state = currentState.value
    if (state.error && state.initialized) {
        await loadCurrentTab()
        return
    }

    if (hasMessageMore(state)) {
        await loadCurrentTab()
    }
}

function isReading(id: string) {
    return Boolean(readingIds.value[id])
}

async function handleMessageTap(item: MessageItem) {
    if (activeTab.value === 'unread') {
        if (isReading(item.id)) return

        readingIds.value = {
            ...readingIds.value,
            [item.id]: true
        }

        try {
            await readMessage(item.id)
            tabs.unread.list = applyMessageReadSuccess(tabs.unread.list, item.id)
            tabs.unread.total = Math.max(0, tabs.unread.total - 1)
            tabs.history = createMessageTabState()
            uni.$emit(MESSAGE_CHANGED_EVENT)
        } catch (error) {
            showToast(getErrorMessage(error, '消息已读失败，请稍后重试'))
            return
        } finally {
            readingIds.value = {
                ...readingIds.value,
                [item.id]: false
            }
        }
    }

    const navigation = resolveMessageNavigation(item.actionUrl)
    if (!navigation.supported) {
        showToast(navigation.message)
        return
    }

    uni.navigateTo({
        url: navigation.url
    })
}

async function handleReadAll() {
    if (!canReadAll.value) return

    readAllLoading.value = true
    try {
        await readAllMessages()
        tabs.unread.list = applyReadAllSuccess(tabs.unread.list)
        tabs.unread.total = 0
        tabs.history = createMessageTabState()
        uni.$emit(MESSAGE_CHANGED_EVENT)
        showToast('已全部标记为已读')
    } catch (error) {
        showToast(getErrorMessage(error, '全部已读失败，请稍后重试'))
    } finally {
        readAllLoading.value = false
    }
}

function showToast(title: string) {
    uni.showToast({
        title,
        icon: 'none'
    })
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
    if (error instanceof Error && error.message) return error.message
    return fallbackMessage
}

function handleAuthExpired() {
    loginUser.value = null
    resetTabs()
}

onLoad(() => {
    uni.$on(AUTH_EXPIRED_EVENT, handleAuthExpired)
})

onShow(async () => {
    await refreshLoginUser()
    if (loginUser.value?.id) {
        await loadCurrentTab(true)
    }
})

onPullDownRefresh(async () => {
    await handleRefresh()
})

onUnload(() => {
    uni.$off(AUTH_EXPIRED_EVENT, handleAuthExpired)
})
</script>

<style lang="scss" scoped>
@import './index';
</style>
