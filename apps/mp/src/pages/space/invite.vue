<template>
    <view class="album-page invite-page">
        <view class="invitation">
            <view class="invite-art"
                ><view class="invite-book"><AlbumCover team /></view
            ></view>
            <view class="invite-body">
                <text class="kind">团队空间邀请</text>
                <text class="title">{{ name }}</text>
                <text class="caption" :class="{ problem: message }">{{
                    message || '接受邀请后，即可查看这个空间的照片。'
                }}</text>
                <button v-if="valid" :disabled="busy" class="action" @tap="accept">
                    {{ busy ? '正在打开空间…' : '接受邀请并进入' }}
                </button>
                <button class="secondary" @tap="openList">我的空间</button>
            </view>
        </view>
        <PolicyConsentModal ref="consent" />
    </view>
</template>
<script setup lang="ts">
import AlbumCover from './album-cover.vue'
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import PolicyConsentModal from '@/components/policy-consent-modal.vue'
import { getLoginUser } from '@/api/user'
import { joinSpace, listMemberships, spaceDetailUrl } from '@/api/space'
import { API_NOT_LOGIN_CODE } from '@/constants/api'
import { RequestError } from '@/services/request'
import { loginWithWechat } from '@/services/auth/wechat-login'

const name = ref('团队空间')
const code = ref('')
const inviteId = ref('')
const spaceId = ref('')
const message = ref('')
const busy = ref(false)
const consent = ref<InstanceType<typeof PolicyConsentModal> | null>(null)
const valid = computed(() => Boolean(inviteId.value && spaceId.value && /^\d{6}$/.test(code.value)))
onLoad(options => {
    code.value = String(options?.code || '')
    inviteId.value = String(options?.inviteId || '')
    spaceId.value = String(options?.spaceId || '')
    const title = String(options?.name || '团队空间')
    try {
        name.value = decodeURIComponent(title)
    } catch {
        name.value = title
    }
    if (!valid.value) message.value = '邀请信息不完整，请联系邀请人重新分享'
})
function openList() {
    uni.switchTab({ url: '/pages/space/index' })
}
async function accept() {
    if (busy.value || !valid.value) return
    busy.value = true
    message.value = ''
    try {
        try {
            await getLoginUser()
        } catch (err) {
            if (!(err instanceof RequestError && err.code === API_NOT_LOGIN_CODE)) throw err
            if (!(await consent.value?.requestConsent())) return
            await loginWithWechat()
        }
        const members = await listMemberships()
        const member = members.some(item => item.space?.id === spaceId.value)
        const target = member ? spaceId.value : (await joinSpace(code.value, inviteId.value, spaceId.value)).spaceId
        uni.redirectTo({ url: spaceDetailUrl(target) })
    } catch (err) {
        message.value = err instanceof Error ? err.message : '加入失败，请重试'
    } finally {
        busy.value = false
    }
}
</script>
<style scoped lang="scss" src="./album.scss"></style>
