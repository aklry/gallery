<template>
    <view v-if="visible" class="consent-overlay" @tap.stop>
        <view class="consent-card">
            <view class="consent-header">
                <text class="consent-title">服务协议与隐私政策</text>
                <text class="consent-subtitle">欢迎使用 映刻 图库</text>
            </view>

            <view class="consent-body">
                <text class="consent-desc"> 在使用我们的服务之前，请您仔细阅读并了解以下条款： </text>
                <view class="consent-links">
                    <view class="consent-link-item" @tap="openUserAgreement">
                        <text class="consent-link-text">《用户服务协议》</text>
                        <text class="consent-link-arrow">›</text>
                    </view>
                    <view class="consent-link-item" @tap="openPrivacyPolicy">
                        <text class="consent-link-text">《隐私权政策》</text>
                        <text class="consent-link-arrow">›</text>
                    </view>
                </view>
                <text class="consent-hint"> 点击"同意并继续"即表示您已阅读并同意上述协议和政策。 </text>
            </view>

            <view class="consent-footer">
                <button class="consent-btn consent-btn--cancel" @tap="handleDisagree">不同意</button>
                <button class="consent-btn consent-btn--agree" @tap="handleAgree">同意并继续</button>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const CONSENT_STORAGE_KEY = 'policy_consent_accepted'

const visible = ref(false)
let resolvePromise: ((value: boolean) => void) | null = null

function checkConsent(): boolean {
    try {
        return uni.getStorageSync(CONSENT_STORAGE_KEY) === true
    } catch {
        return false
    }
}

function saveConsent() {
    try {
        uni.setStorageSync(CONSENT_STORAGE_KEY, true)
    } catch {
        // silent
        console.log('slient')
    }
}

function requestConsent(): Promise<boolean> {
    if (checkConsent()) {
        return Promise.resolve(true)
    }

    visible.value = true
    return new Promise<boolean>(resolve => {
        resolvePromise = resolve
    })
}

function handleAgree() {
    saveConsent()
    visible.value = false
    resolvePromise?.(true)
    resolvePromise = null
}

function handleDisagree() {
    visible.value = false
    resolvePromise?.(false)
    resolvePromise = null
}

function openUserAgreement() {
    uni.navigateTo({ url: '/pages/policy/user-agreement' })
}

function openPrivacyPolicy() {
    uni.navigateTo({ url: '/pages/policy/privacy-policy' })
}

defineExpose({
    requestConsent,
    checkConsent
})
</script>

<style lang="scss" scoped>
.consent-overlay {
    position: fixed;
    inset: 0;
    background: rgb(0 0 0 / 50%);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
    padding: 60rpx 48rpx;
}

.consent-card {
    width: 100%;
    background: #fff;
    border-radius: 28rpx;
    overflow: hidden;
    animation: consent-slide-up 0.3s ease-out;
}

@keyframes consent-slide-up {
    from {
        opacity: 0;
        transform: translateY(40rpx);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.consent-header {
    padding: 48rpx 40rpx 24rpx;
    text-align: center;
}

.consent-title {
    display: block;
    font-size: 36rpx;
    font-weight: 700;
    color: #1a1a1a;
    margin-bottom: 12rpx;
}

.consent-subtitle {
    display: block;
    font-size: 26rpx;
    color: #999;
}

.consent-body {
    padding: 24rpx 40rpx 20rpx;
}

.consent-desc {
    display: block;
    font-size: 28rpx;
    color: #555;
    line-height: 1.7;
    margin-bottom: 28rpx;
}

.consent-links {
    margin-bottom: 28rpx;
}

.consent-link-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 24rpx 28rpx;
    margin-bottom: 16rpx;
    background: #f8f9fa;
    border-radius: 16rpx;
    transition: background 0.2s;

    &:active {
        background: #f0f1f3;
    }
}

.consent-link-text {
    font-size: 30rpx;
    color: #10b981;
    font-weight: 500;
}

.consent-link-arrow {
    font-size: 36rpx;
    color: #ccc;
}

.consent-hint {
    display: block;
    font-size: 24rpx;
    color: #999;
    line-height: 1.6;
}

.consent-footer {
    display: flex;
    padding: 20rpx 40rpx 48rpx;
    gap: 24rpx;
}

.consent-btn {
    flex: 1;
    height: 88rpx;
    border-radius: 44rpx;
    font-size: 30rpx;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    line-height: 1;

    &::after {
        border: none;
    }
}

.consent-btn--cancel {
    background: #f3f4f6;
    color: #666;

    &:active {
        background: #e5e7eb;
    }
}

.consent-btn--agree {
    background: linear-gradient(135deg, #10b981, #059669);
    color: #fff;

    &:active {
        background: linear-gradient(135deg, #059669, #047857);
    }
}
</style>
