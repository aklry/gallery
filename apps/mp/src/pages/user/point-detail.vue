<template>
    <view class="page">
        <view class="panel">
            <view class="panel__header">
                <view class="panel__title-block">
                    <text class="panel__title">积分明细</text>
                    <text class="panel__desc">展示积分增加与减少记录</text>
                </view>
                <view class="panel__refresh" hover-class="panel__refresh--hover" @tap="handleRefreshPointRecords">
                    刷新
                </view>
            </view>
        </view>

        <scroll-view class="record-scroll" scroll-y @scrolltolower="handleReachBottom">
            <view v-if="recordState.loading && !recordState.initialized" class="state">
                <text class="state__title">正在加载...</text>
            </view>
            <view v-else-if="recordState.error && !recordState.initialized" class="state">
                <text class="state__title">加载失败</text>
                <text class="state__desc">{{ recordState.error }}</text>
                <view class="state__button" @tap="fetchPointRecords(true)">重新加载</view>
            </view>
            <view v-else-if="!recordState.list.length" class="state">
                <text class="state__title">暂无积分记录</text>
                <text class="state__desc">签到或使用 AI 功能后，积分变化会展示在这里</text>
            </view>
            <view v-else class="record-list">
                <view v-for="record in recordState.list" :key="record.id" class="record-card">
                    <view class="record-icon" :class="`record-icon--${getRecordAmountKind(record)}`">
                        <text>{{ getRecordAmountKind(record) === 'income' ? '+' : '-' }}</text>
                    </view>
                    <view class="record-main">
                        <view class="record-row">
                            <text class="record-title">{{ getRecordTitle(record) }}</text>
                            <text class="record-amount" :class="`record-amount--${getRecordAmountKind(record)}`">
                                {{ formatPointAmount(record.amount) }}
                            </text>
                        </view>
                        <view class="record-meta">
                            <text class="record-type">{{ getPointRecordTypeText(record.type) }}</text>
                            <text class="record-time">{{ formatPointRecordTime(record.createTime) }}</text>
                        </view>
                        <text v-if="record.bizId" class="record-biz">业务ID {{ record.bizId }}</text>
                    </view>
                </view>

                <view class="footer" hover-class="footer--hover" @tap="handleReachBottom">
                    {{ getPointRecordFooterText(recordState) }}
                </view>
            </view>
        </scroll-view>
    </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { listPointRecords, type PointRecord } from '@/api/point'
import { getLoginUser } from '@/api/user'
import type { UserInfo } from '@/api/types'
import { RequestError } from '@/services/request'
import {
    createPointRecordState,
    formatPointAmount,
    formatPointRecordTime,
    getPointAmountKind,
    getPointRecordFooterText,
    getPointRecordTypeText,
    hasPointRecordMore,
    normalizePointRecordPage
} from './point-detail'

const recordState = reactive(createPointRecordState())
const loginUser = ref<UserInfo | null>(null)
const userLoading = ref(false)

async function refreshLoginUser() {
    if (userLoading.value) return Boolean(loginUser.value?.id)

    userLoading.value = true
    try {
        loginUser.value = await getLoginUser()
        return true
    } catch (error) {
        loginUser.value = null
        showPointError(error, '请先登录')
        return false
    } finally {
        userLoading.value = false
    }
}

async function fetchPointRecords(reset = false) {
    const isReady = loginUser.value?.id || (await refreshLoginUser())
    if (!isReady) {
        recordState.error = '请先登录'
        recordState.initialized = false
        return
    }

    if (recordState.loading) return
    if (!reset && recordState.initialized && !hasPointRecordMore(recordState)) return

    if (reset) {
        recordState.current = 1
    }

    recordState.loading = true
    recordState.error = ''
    try {
        const page = normalizePointRecordPage(
            await listPointRecords(String(recordState.current), String(recordState.pageSize))
        )
        recordState.list = reset ? page.list : recordState.list.concat(page.list)
        recordState.total = page.total
        recordState.current += 1
        recordState.initialized = true
    } catch (error) {
        recordState.error = getErrorMessage(error, '获取积分明细失败')
        if (recordState.initialized) {
            showPointError(error, recordState.error)
        }
    } finally {
        recordState.loading = false
    }
}

async function handleRefreshPointRecords() {
    await fetchPointRecords(true)
}

async function handleReachBottom() {
    if (recordState.loading) return

    if (recordState.error && recordState.initialized) {
        await fetchPointRecords()
        return
    }

    if (hasPointRecordMore(recordState)) {
        await fetchPointRecords()
    }
}

function getRecordAmountKind(record: PointRecord) {
    return getPointAmountKind(record.amount)
}

function getRecordTitle(record: PointRecord) {
    return record.description || getPointRecordTypeText(record.type)
}

function showPointError(error: unknown, fallbackMessage: string) {
    if (error instanceof RequestError) return

    uni.showToast({
        title: getErrorMessage(error, fallbackMessage),
        icon: 'none'
    })
}

function getErrorMessage(error: unknown, fallbackMessage: string) {
    if (error instanceof Error && error.message) return error.message
    return fallbackMessage
}

onLoad(() => {
    void fetchPointRecords(true)
})
</script>

<style>
page {
    height: 100%;
    background: var(--page-bg);
}

.page {
    height: 100vh;
    box-sizing: border-box;
    padding: 24rpx;
    display: flex;
    flex-direction: column;
}

.panel {
    flex: 0 0 auto;
    background: var(--card-bg);
    border-radius: 32rpx;
    padding: 28rpx;
    margin-bottom: 24rpx;
    box-shadow: var(--shadow-sm);
    border: 1rpx solid var(--border-light);
}

.panel__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20rpx;
}

.panel__title-block {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
}

.panel__title {
    color: var(--text-primary);
    font-size: 34rpx;
    font-weight: 700;
    line-height: 46rpx;
}

.panel__desc {
    margin-top: 6rpx;
    color: var(--text-secondary);
    font-size: 24rpx;
    line-height: 34rpx;
}

.panel__refresh {
    flex: 0 0 auto;
    padding: 10rpx 22rpx;
    border-radius: 999rpx;
    background: #ecfdf5;
    color: #059669;
    font-size: 24rpx;
    font-weight: 600;
    line-height: 34rpx;
}

.panel__refresh--hover {
    opacity: 0.72;
}

.record-scroll {
    flex: 1;
    min-height: 0;
}

.state {
    min-height: 60vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 48rpx;
    text-align: center;
}

.state__title {
    color: var(--text-primary);
    font-size: 32rpx;
    font-weight: 700;
    line-height: 44rpx;
}

.state__desc {
    margin-top: 12rpx;
    color: var(--text-secondary);
    font-size: 26rpx;
    line-height: 38rpx;
}

.state__button {
    margin-top: 28rpx;
    padding: 14rpx 34rpx;
    border-radius: 999rpx;
    background: #10b981;
    color: #fff;
    font-size: 28rpx;
    font-weight: 600;
    line-height: 40rpx;
}

.record-list {
    display: flex;
    flex-direction: column;
    gap: 20rpx;
    padding-bottom: 24rpx;
}

.record-card {
    display: flex;
    align-items: flex-start;
    gap: 20rpx;
    padding: 24rpx;
    border-radius: 24rpx;
    background: var(--card-bg);
    border: 1rpx solid var(--border-color);
    box-shadow: var(--shadow-sm);
}

.record-icon {
    width: 72rpx;
    height: 72rpx;
    flex: 0 0 72rpx;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 34rpx;
    font-weight: 800;
}

.record-icon--income {
    background: rgb(16 185 129 / 12%);
    color: #059669;
}

.record-icon--expense {
    background: rgb(244 63 94 / 10%);
    color: #e11d48;
}

.record-main {
    flex: 1;
    min-width: 0;
}

.record-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 18rpx;
}

.record-title {
    flex: 1;
    min-width: 0;
    color: var(--text-primary);
    font-size: 30rpx;
    font-weight: 700;
    line-height: 42rpx;
    word-break: break-all;
}

.record-amount {
    flex: 0 0 auto;
    font-size: 32rpx;
    font-weight: 800;
    line-height: 42rpx;
}

.record-amount--income {
    color: #059669;
}

.record-amount--expense {
    color: #e11d48;
}

.record-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12rpx;
    margin-top: 14rpx;
}

.record-type,
.record-time,
.record-biz {
    max-width: 100%;
    border-radius: 999rpx;
    font-size: 22rpx;
    line-height: 30rpx;
}

.record-type {
    padding: 4rpx 12rpx;
    background: rgb(16 185 129 / 10%);
    color: #059669;
}

.record-time {
    padding: 4rpx 12rpx;
    background: var(--card-bg-secondary);
    color: var(--text-secondary);
}

.record-biz {
    display: block;
    margin-top: 12rpx;
    color: var(--text-muted);
    word-break: break-all;
}

.footer {
    padding: 24rpx 0 12rpx;
    color: var(--text-muted);
    font-size: 24rpx;
    line-height: 34rpx;
    text-align: center;
}

.footer--hover {
    color: #059669;
}
</style>
