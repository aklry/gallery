<template>
    <wd-popup
        :model-value="modelValue"
        position="bottom"
        custom-class="calendar-popup-modern"
        @update:model-value="$emit('update:modelValue', $event)"
        @close="handleClose"
        safe-area-inset-bottom
    >
        <view class="scp-container">
            <!-- 头部装饰线 -->
            <view class="scp-drag-indicator"></view>

            <view class="scp-header">
                <text class="scp-title">签到历程</text>
                <text class="scp-subtitle">{{ currentMonthStr.year }}年{{ currentMonthStr.month }}月</text>
            </view>

            <!-- 数据统计卡片 -->
            <view class="scp-stats-wrapper">
                <view class="scp-stat-card bg-gradient-emerald">
                    <view class="scp-stat-icon-wrap">
                        <image class="scp-coin-icon" src="/static/points-coin.svg" mode="aspectFit" />
                    </view>
                    <view class="scp-stat-info">
                        <text class="scp-stat-value">{{ balance }}</text>
                        <text class="scp-stat-label">当前积分</text>
                    </view>
                </view>
                <view class="scp-stat-card bg-gradient-blue">
                    <view class="scp-stat-icon-wrap">
                        <text class="scp-stat-icon">&#x1F4C5;</text>
                        <!-- Calendar emoji -->
                    </view>
                    <view class="scp-stat-info">
                        <text class="scp-stat-value"
                            >{{ signedDates.length }} <text class="scp-stat-unit">天</text></text
                        >
                        <text class="scp-stat-label">本月签到</text>
                    </view>
                </view>
            </view>

            <!-- 日历主体 -->
            <view class="scp-calendar-card">
                <view class="scp-weekdays">
                    <text v-for="w in ['日', '一', '二', '三', '四', '五', '六']" :key="w" class="scp-weekday">{{
                        w
                    }}</text>
                </view>
                <view class="scp-days">
                    <view v-for="(day, idx) in monthDays" :key="idx" class="scp-day-wrap">
                        <view
                            v-if="day.day"
                            class="scp-day"
                            :class="{
                                'scp-day--signed': day.signed,
                                'scp-day--today': day.isToday
                            }"
                        >
                            <text class="scp-day-num">{{ day.day }}</text>
                            <view v-if="day.signed" class="scp-day-check">
                                <text class="scp-check-icon">✓</text>
                            </view>
                        </view>
                    </view>
                </view>
            </view>
        </view>
    </wd-popup>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
    modelValue: boolean
    balance: number
    signedDates: string[]
}>()

const emit = defineEmits<{
    (e: 'update:modelValue', value: boolean): void
    (e: 'close'): void
}>()

function handleClose() {
    emit('update:modelValue', false)
    emit('close')
}

const currentMonthStr = computed(() => {
    const d = new Date()
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
})

const monthDays = computed(() => {
    const today = new Date()
    const { year, month } = currentMonthStr.value
    const firstDay = new Date(year, month - 1, 1)
    const lastDay = new Date(year, month, 0)

    const startDayOfWeek = firstDay.getDay()
    const totalDays = lastDay.getDate()

    const days = []
    for (let i = 0; i < startDayOfWeek; i++) {
        days.push({ day: null })
    }
    for (let i = 1; i <= totalDays; i++) {
        const dStr = `${year}-${String(month).padStart(2, '0')}-${String(i).padStart(2, '0')}`
        const isToday = i === today.getDate() && month === today.getMonth() + 1 && year === today.getFullYear()
        days.push({
            day: i,
            dateStr: dStr,
            signed: props.signedDates.includes(dStr),
            isToday
        })
    }
    return days
})
</script>

<style lang="scss" scoped>
:deep(.calendar-popup-modern) {
    background: transparent !important;
}

.scp-container {
    background: var(--card-bg);
    border-top-left-radius: 48rpx;
    border-top-right-radius: 48rpx;
    padding: 32rpx 40rpx 48rpx;
    display: flex;
    flex-direction: column;
    box-shadow: 0 -10rpx 40rpx rgb(0 0 0 / 5%);
}

.scp-drag-indicator {
    width: 80rpx;
    height: 10rpx;
    background: var(--border-color);
    border-radius: 10rpx;
    margin: 0 auto 32rpx;
}

.scp-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    margin-bottom: 40rpx;
}

.scp-title {
    font-size: 40rpx;
    font-weight: 800;
    color: var(--text-primary);
    line-height: 1.2;
}

.scp-subtitle {
    font-size: 28rpx;
    color: var(--text-secondary);
    font-weight: 500;
    line-height: 1.2;
    padding-bottom: 4rpx;
}

.scp-stats-wrapper {
    display: flex;
    gap: 24rpx;
    margin-bottom: 40rpx;
}

.scp-stat-card {
    flex: 1;
    border-radius: 32rpx;
    padding: 32rpx 24rpx;
    display: flex;
    align-items: center;
    gap: 20rpx;
    position: relative;
    overflow: hidden;
}

.scp-stat-card::before {
    content: '';
    position: absolute;
    top: -30rpx;
    right: -30rpx;
    width: 120rpx;
    height: 120rpx;
    border-radius: 50%;
    background: rgb(255 255 255 / 15%);
}

.bg-gradient-emerald {
    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    box-shadow: 0 8rpx 24rpx rgb(16 185 129 / 20%);
}

.bg-gradient-blue {
    background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
    box-shadow: 0 8rpx 24rpx rgb(59 130 246 / 20%);
}

.scp-stat-icon-wrap {
    width: 72rpx;
    height: 72rpx;
    border-radius: 20rpx;
    background: rgb(255 255 255 / 20%);
    display: flex;
    align-items: center;
    justify-content: center;
    backdrop-filter: blur(4px);
}

.scp-stat-icon {
    font-size: 36rpx;
}

.scp-coin-icon {
    width: 36rpx;
    height: 36rpx;
}

.scp-stat-info {
    display: flex;
    flex-direction: column;
    gap: 4rpx;
    z-index: 1;
}

.scp-stat-value {
    font-size: 36rpx;
    font-weight: 800;
    color: #fff;
    line-height: 1;
}

.scp-stat-unit {
    font-size: 24rpx;
    font-weight: 500;
}

.scp-stat-label {
    font-size: 24rpx;
    color: rgb(255 255 255 / 90%);
}

.scp-calendar-card {
    background: var(--page-bg);
    border-radius: 32rpx;
    padding: 32rpx 24rpx;
    box-shadow: inset 0 2rpx 10rpx rgb(0 0 0 / 2%);
}

.scp-weekdays {
    display: flex;
    margin-bottom: 24rpx;
}

.scp-weekday {
    flex: 1;
    text-align: center;
    font-size: 26rpx;
    color: var(--text-secondary);
    font-weight: 600;
}

.scp-days {
    display: flex;
    flex-wrap: wrap;
    row-gap: 16rpx;
}

.scp-day-wrap {
    width: 14.28%;
    display: flex;
    justify-content: center;
    align-items: center;
    height: 80rpx;
}

.scp-day {
    width: 72rpx;
    height: 72rpx;
    border-radius: 24rpx;
    display: flex;
    justify-content: center;
    align-items: center;
    position: relative;
    transition: all 0.2s ease;
}

.scp-day-num {
    font-size: 28rpx;
    font-weight: 600;
    color: var(--text-primary);
    z-index: 2;
}

.scp-day--today {
    background: rgb(16 185 129 / 10%);
    color: #10b981;
}

.scp-day--today .scp-day-num {
    color: #10b981;
}

.scp-day--signed {
    background: #10b981;
    box-shadow: 0 4rpx 12rpx rgb(16 185 129 / 30%);
}

.scp-day--signed .scp-day-num {
    color: #fff;
}

.scp-day-check {
    position: absolute;
    bottom: -6rpx;
    right: -6rpx;
    width: 28rpx;
    height: 28rpx;
    background: #fff;
    border-radius: 50%;
    display: flex;
    justify-content: center;
    align-items: center;
    box-shadow: 0 2rpx 6rpx rgb(0 0 0 / 10%);
    z-index: 3;
}

.scp-check-icon {
    font-size: 20rpx;
    color: #10b981;
    font-weight: 900;
}
</style>
