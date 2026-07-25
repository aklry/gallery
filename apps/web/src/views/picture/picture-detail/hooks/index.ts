import { message, Modal } from 'ant-design-vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { pictureControllerDeletePictureV1, pictureControllerRecordPictureViewV1 } from '@/api/picture'
import { pictureCollectionControllerFavoritePictureCollectionV1 } from '@/api/pictureCollection'
import { pictureDownloadControllerRecordPictureDownloadV1 } from '@/api/pictureDownload'
import { pictureLikeControllerLikePictureV1 } from '@/api/pictureLike'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '@/store/modules/user'
import { downloadPicture as download } from '@/utils'
import { pictureDetailCache } from '@/utils/picture-detail-cache'
import { AppRoutePath } from '@/router/paths'
import { buildLoginRedirectPath } from '@/router/auth'

const SEO_SCRIPT_ID = 'picture-jsonld'

function injectStructuredData(picture: API.GetPictureVoModel) {
    removeStructuredData()
    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'ImageObject',
        name: picture.name,
        contentUrl: picture.url,
        thumbnailUrl: picture.thumbnailUrl || picture.url,
        description: picture.introduction || picture.name,
        width: { '@type': 'QuantitativeValue', value: picture.picWidth },
        height: { '@type': 'QuantitativeValue', value: picture.picHeight },
        encodingFormat: picture.picFormat,
        datePublished: picture.createTime,
        dateModified: picture.editTime,
        author: picture.user ? { '@type': 'Person', name: picture.user.userName } : undefined
    }
    const script = document.createElement('script')
    script.id = SEO_SCRIPT_ID
    script.type = 'application/ld+json'
    script.textContent = JSON.stringify(jsonLd)
    document.head.appendChild(script)
}

function removeStructuredData() {
    const existing = document.getElementById(SEO_SCRIPT_ID)
    if (existing) existing.remove()
}

function updatePageMeta(picture: API.GetPictureVoModel) {
    document.title = `${picture.name} - 映刻`
    const desc = picture.introduction || picture.name
    setMeta('description', desc)
    setMeta('og:title', picture.name, 'property')
    setMeta('og:description', desc, 'property')
    setMeta('og:image', picture.url, 'property')
    setMeta('og:type', 'article', 'property')
    setMeta('twitter:title', picture.name)
    setMeta('twitter:description', desc)
    setMeta('twitter:image', picture.url)
}

function setMeta(name: string, content: string, attr: 'name' | 'property' = 'name') {
    let el = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null
    if (el) {
        el.content = content
    } else {
        el = document.createElement('meta')
        el.setAttribute(attr, name)
        el.content = content
        document.head.appendChild(el)
    }
}

const usePictureDetail = (id: string) => {
    const picture = ref<API.GetPictureVoModel>()
    const router = useRouter()
    const route = useRoute()
    const userStore = useUserStore()
    const spaceId = route.query.spaceId as string
    const canEditOrDelete = computed(() => {
        const user = userStore.loginUser
        if (!user || !user.id) return false
        const pictureUser = picture.value?.user
        return user.id === pictureUser?.id || user.userRole === 'admin'
    })
    const getPictureDetail = async () => {
        try {
            picture.value = await pictureDetailCache.get(id)
            if (picture.value) {
                updatePageMeta(picture.value)
                injectStructuredData(picture.value)
            }
        } catch (error) {
            message.error(error instanceof Error ? error.message : '获取图片详情失败')
        }
    }
    const recordPictureView = async () => {
        try {
            const res = await pictureControllerRecordPictureViewV1({
                pictureId: id
            })
            if (res.code === 1 && res.data && picture.value) {
                picture.value.viewNumber = (picture.value.viewNumber ?? 0) + 1
            }
        } catch {
            // 浏览统计失败不应影响详情加载
        }
    }
    const deletePicture = async () => {
        Modal.confirm({
            title: '确定要删除这张图片吗？',
            content: '删除后将无法恢复',
            okText: '删除',
            cancelText: '取消',
            onOk: async () => {
                try {
                    if (!canEditOrDelete.value) {
                        message.error('您没有权限删除这张图片')
                        return
                    }
                    const res = await pictureControllerDeletePictureV1({ id })
                    if (res.code === 1) {
                        pictureDetailCache.invalidate(id)
                        message.success('删除图片成功')
                    } else {
                        message.error(res.message || '删除图片失败')
                        return
                    }
                    setTimeout(() => {
                        router.push(AppRoutePath.Home)
                    }, 1000)
                } catch (error) {
                    message.error('删除图片失败')
                }
            }
        })
    }
    const editPicture = () => {
        if (!canEditOrDelete.value) {
            message.error('您没有权限编辑这张图片')
            return
        }
        if (spaceId) {
            router.push(`${AppRoutePath.PictureAdd}?id=${id}&spaceId=${spaceId}`)
        } else {
            router.push(`${AppRoutePath.PictureAdd}?id=${id}`)
        }
    }
    const downloadPicture = async (url?: string, filename?: string) => {
        if (!userStore.loginUser.id) {
            message.info('请先登录，登录后将自动为您下载')
            const targetPath = route.fullPath + (route.fullPath.includes('?') ? '&' : '?') + 'action=download'
            router.push(buildLoginRedirectPath(targetPath))
            return
        }
        if (picture.value?.id) {
            try {
                await pictureDownloadControllerRecordPictureDownloadV1({
                    pictureId: picture.value.id
                })
            } catch {
                // 下载本身不应依赖统计接口成功
            }
        }
        try {
            const result = await download(url, filename)
            if (result.native && result.saved) {
                message.success('图片已保存')
            }
        } catch {
            message.error('下载失败，请重试')
        }
    }
    onMounted(async () => {
        await getPictureDetail()
        void recordPictureView()
        // 登录回跳后自动触发下载逻辑
        if (route.query.action === 'download' && userStore.loginUser.id && picture.value) {
            await downloadPicture(picture.value.url, picture.value.name)
            // 清除 action 参数防刷新重复下载
            const query = { ...route.query }
            delete query.action
            router.replace({ query })
        }
    })
    const handleCollect = async (pictureId: string) => {
        if (!userStore.loginUser.id) {
            message.info('请先登录')
            return
        }
        try {
            const res = await pictureCollectionControllerFavoritePictureCollectionV1({
                pictureId,
                status: picture.value?.isCollect ? 'CANCELLED' : 'ACTIVE'
            })
            if (res.code !== 1) {
                message.error(res.message || '收藏失败')
                return
            }
            pictureDetailCache.invalidate(id)
            await getPictureDetail()
            message.success(res.message)
        } catch (error) {
            message.error(error instanceof Error ? error.message : '收藏失败')
        }
    }
    const handleLike = async () => {
        if (!userStore.loginUser.id) {
            message.info('请先登录')
            return
        }
        if (!picture.value?.id) {
            message.error('图片信息不存在')
            return
        }
        try {
            const res = await pictureLikeControllerLikePictureV1({
                pictureId: picture.value.id,
                status: picture.value?.isLike ? 'CANCELLED' : 'ACTIVE'
            })
            if (res.code !== 1) {
                message.error(res.message || '点赞失败')
                return
            }
            pictureDetailCache.invalidate(id)
            await getPictureDetail()
            message.success(res.message)
        } catch (error) {
            message.error(error instanceof Error ? error.message : '点赞失败')
        }
    }
    onUnmounted(() => {
        removeStructuredData()
    })
    return {
        picture,
        deletePicture,
        canEditOrDelete,
        editPicture,
        downloadPicture,
        handleLike,
        handleCollect
    }
}

export default usePictureDetail
