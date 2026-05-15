<template>
    <view class="about-page">
        <view class="about-content">
            <view class="logo-wrapper">
                <image class="app-logo" src="/static/logo.svg" mode="aspectFit" />
            </view>
            <text class="app-name">映刻图库</text>
            <text class="app-desc">一款专为摄影师与图片爱好者打造的高质量图片管理与分享平台。</text>
        </view>

        <!-- 底部备案信息 -->
        <view class="page-footer">
            <text class="icp-text" @tap="handleCopyIcp">粤ICP备2024244039号-3X</text>
            <text class="copyright-text">Copyright © {{ currentYear }} 映刻图库 All Rights Reserved.</text>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
function handleCopyIcp() {
    uni.setClipboardData({
        data: '粤ICP备2024244039号-3X',
        success: () => {
            uni.showToast({
                title: '备案号已复制',
                icon: 'none'
            })
        }
    })
}
const currentYear = ref(new Date().getFullYear())
</script>

<style lang="scss" scoped>
@import 'index';
</style>
