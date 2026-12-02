<template>
    <view class="space-screen">
        <view class="album-page">
            <view class="heading">
                <text class="title">我的空间</text>
                <button
                    v-if="userId && owned.length < 2 && !loading && !error && !creating"
                    class="action compact"
                    @tap="startCreate"
                >
                    ＋ 创建空间
                </button>
            </view>
            <view v-if="loading" class="status">正在读取空间…</view>
            <view v-else-if="error" class="state-card">
                <text class="state-title">{{ error }}</text>
                <button class="secondary" @tap="refresh">重新加载</button>
            </view>
            <view v-else-if="!userId" class="state-card">
                <view class="display-book"><AlbumCover /></view>
                <text class="state-title">登录后查看你的相册</text>
                <button class="action" @tap="openLogin">去登录</button>
            </view>
            <template v-else>
                <view v-if="creating" class="panel">
                    <text class="section-title">创建空间</text>
                    <view class="type-options">
                        <button
                            v-for="type in availableTypes"
                            :key="type"
                            class="type-option"
                            :class="{ chosen: type === spaceType }"
                            @tap="spaceType = type"
                        >
                            {{ type ? '团队空间' : '个人空间' }}
                        </button>
                    </view>
                    <text class="caption">个人空间和团队空间各可创建一个</text>
                    <input v-model="name" class="field" maxlength="30" placeholder="输入空间名称" />
                    <view class="toolbar">
                        <button class="action" :disabled="!name.trim() || saving" @tap="submit">确认创建</button>
                        <button class="secondary" :disabled="saving" @tap="creating = false">取消</button>
                    </view>
                </view>
                <view class="tabs">
                    <button class="tab" :class="{ selected: !showJoined }" @tap="showJoined = false">
                        我创建的 <text class="count">{{ owned.length }}</text>
                    </button>
                    <button class="tab" :class="{ selected: showJoined }" @tap="showJoined = true">
                        我加入的 <text class="count">{{ joined.length }}</text>
                    </button>
                </view>
                <view v-if="visibleSpaces.length" class="shelf">
                    <view
                        v-for="space in visibleSpaces"
                        :key="space.id"
                        class="album-tile"
                        hover-class="pressed"
                        @tap="openSpace(space.id)"
                    >
                        <view class="tile-cover"
                            ><AlbumCover :src="space.coverUrl || covers[space.id]" :team="space.spaceType === 1"
                        /></view>
                        <text class="album-name">{{ space.spaceName }}</text>
                        <text class="caption"
                            >{{ space.spaceType ? '团队空间' : '个人空间' }} · {{ space.totalCount }} 张</text
                        >
                    </view>
                </view>
                <view v-else-if="!creating" class="state-card">
                    <view class="display-book"><AlbumCover :team="showJoined" /></view>
                    <text class="state-title">{{ showJoined ? '还没有加入团队空间' : '还没有创建空间' }}</text>
                    <text class="caption">{{
                        showJoined ? '打开好友发来的微信邀请卡，即可加入。' : '创建一个空间，收好自己的照片。'
                    }}</text>
                </view>
            </template>
        </view>
        <app-tabbar :current="1" />
    </view>
</template>
<script setup lang="ts">
import AlbumCover from './album-cover.vue'
import { computed, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import AppTabbar from '@/components/app-tabbar.vue'
import { getLoginUser } from '@/api/user'
import { listPictures } from '@/api/picture'
import { createSpace, listMemberships, listOwnedSpaces, spaceDetailUrl, type Space } from '@/api/space'
import { API_NOT_LOGIN_CODE } from '@/constants/api'
import { RequestError } from '@/services/request'

const userId = ref('')
const loading = ref(true)
const error = ref('')
const owned = ref<Space[]>([])
const joined = ref<Space[]>([])
const showJoined = ref(false)
const covers = ref<Record<string, string>>({})
const creating = ref(false)
const saving = ref(false)
const name = ref('')
const spaceType = ref(0)
const visibleSpaces = computed(() => (showJoined.value ? joined.value : owned.value))
const availableTypes = computed(() => [0, 1].filter(type => !owned.value.some(space => space.spaceType === type)))

watch(visibleSpaces, async (spaces, _, onCleanup) => {
    let active = true
    onCleanup(() => {
        active = false
    })
    for (const space of spaces) {
        if (!active) return
        if (space.coverUrl || !Number(space.totalCount)) continue
        try {
            const { list } = await listPictures({
                spaceId: space.id,
                current: '1',
                pageSize: '1',
                sortField: 'createTime',
                sortOrder: 'desc'
            })
            if (active && list[0]) covers.value[space.id] = list[0].thumbnailUrl || list[0].url
        } catch {
            /* Keep the space initial when no cover is available. */
        }
    }
})

let revision = 0
async function refresh() {
    const request = ++revision
    loading.value = true
    error.value = ''
    creating.value = false
    try {
        const user = await getLoginUser()
        const [mine, memberships] = await Promise.all([listOwnedSpaces(user.id), listMemberships()])
        if (request !== revision) return
        userId.value = user.id
        covers.value = {}
        owned.value = mine.list
        joined.value = memberships.map(item => item.space).filter(space => space && space.userId !== user.id)
    } catch (err) {
        if (request !== revision) return
        owned.value = []
        joined.value = []
        userId.value = ''
        if (!(err instanceof RequestError && err.code === API_NOT_LOGIN_CODE)) error.value = '空间读取失败'
    } finally {
        if (request === revision) loading.value = false
    }
}
function openSpace(id: string) {
    uni.navigateTo({ url: spaceDetailUrl(id) })
}
function openLogin() {
    uni.switchTab({ url: '/pages/user/index' })
}
function startCreate() {
    spaceType.value = availableTypes.value[0]
    name.value = ''
    creating.value = true
}
async function submit() {
    if (saving.value || !name.value.trim()) return
    saving.value = true
    try {
        const id = await createSpace(name.value.trim(), spaceType.value)
        creating.value = false
        showJoined.value = false
        await refresh()
        openSpace(id)
    } catch {
        /* Request errors are displayed by the API client. */
    } finally {
        saving.value = false
    }
}
onShow(refresh)
</script>
<style scoped lang="scss" src="./album.scss"></style>
