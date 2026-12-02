<template>
    <view class="book" :class="{ 'book--team': team }">
        <image v-if="src && !failed" class="book-photo" mode="aspectFill" :src="src" @error="failed = true" />
        <view v-else class="book-stamp"><image src="/static/space.png" mode="aspectFit" /></view>
        <view class="binding" />
    </view>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
const props = defineProps<{ src?: string; team?: boolean }>()
const failed = ref(false)
watch(
    () => props.src,
    () => {
        failed.value = false
    }
)
</script>
<style scoped lang="scss">
.book {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 8rpx 20rpx 20rpx 8rpx;
    background: repeating-linear-gradient(90deg, transparent 0 3rpx, rgb(255 255 255 / 5%) 3rpx 5rpx),
        linear-gradient(125deg, #477565, #23483e);
    box-shadow:
        0 4rpx 0 #ccd0c6,
        0 7rpx 0 #e2e2d9,
        0 12rpx 18rpx rgb(21 39 32 / 12%);
}
.book--team {
    background: repeating-linear-gradient(90deg, transparent 0 3rpx, rgb(255 255 255 / 6%) 3rpx 5rpx),
        linear-gradient(125deg, #b3946c, #806143);
}
.book-photo {
    position: absolute;
    inset: 0;
    height: 100%;
    width: 100%;
}
.binding {
    position: absolute;
    inset: 0 auto 0 0;
    width: 7%;
    border-right: 2rpx solid rgb(255 255 255 / 24%);
    background: linear-gradient(90deg, rgb(0 0 0 / 14%), transparent 55%, rgb(0 0 0 / 18%));
}
.book-stamp {
    width: 34%;
    height: 37%;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2rpx solid rgb(255 255 255 / 42%);
    border-radius: 4rpx;
}
.book-stamp image {
    width: 64%;
    height: 72%;
    filter: brightness(0) invert(1);
    opacity: 0.84;
}
</style>
