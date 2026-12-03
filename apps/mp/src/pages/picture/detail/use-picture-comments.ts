import { computed, nextTick, ref, type Ref } from 'vue'
import { createComment, deleteComment, listComments, reportComment, type PictureComment } from '@/api/comment'

export function scrollToComments(selector = '#comments') {
    void nextTick(() => uni.pageScrollTo({ selector, duration: 250 }))
}

export function usePictureComments(pictureId: Ref<string>, ensureLoggedIn: () => Promise<boolean>) {
    const threads = ref<PictureComment[]>([])
    const count = ref<number | null>(null)
    const current = ref(1)
    const pages = ref(1)
    const error = ref('')
    const loading = ref(false)
    const saving = ref(false)
    const busy = computed(() => loading.value || saving.value)
    const replyTo = ref<PictureComment | null>(null)
    const draft = ref('')
    const highlighted = ref('')
    const inputFocused = ref(false)
    let lastRequest: { page: number; target?: string } = { page: 1 }
    let pendingSubmission: { fingerprint: string; key: string } | undefined

    async function load(page = 1, target?: string, scroll = false) {
        if (loading.value) return
        lastRequest = { page, target }
        loading.value = true
        error.value = ''
        try {
            const result = await listComments(pictureId.value, page, target)
            threads.value = result.list
            count.value = result.commentCount
            current.value = Number(result.current)
            pages.value = Math.max(1, Math.ceil(result.total / result.pageSize))
            const found =
                target && result.list.some(row => row.id === target || row.replies?.some(r => r.id === target))
            highlighted.value = found ? target! : ''
            if (target && !found) uni.showToast({ title: '这条评论已不可见', icon: 'none' })
            if (scroll || target) scrollToComments(found ? '#comment-' + target : '#comments')
        } catch (err) {
            error.value = err instanceof Error ? err.message : '评论加载失败'
        } finally {
            loading.value = false
        }
    }

    function retry() {
        return load(lastRequest.page, lastRequest.target, true)
    }

    function startReply(root: PictureComment) {
        if (busy.value) return
        replyTo.value = root
        scrollToComments('#comment-editor')
        inputFocused.value = true
    }

    async function submit() {
        const content = draft.value.trim()
        if (!content || busy.value) return
        saving.value = true
        try {
            if (!(await ensureLoggedIn())) return
            const parentId = replyTo.value?.id
            const fingerprint = JSON.stringify([pictureId.value, parentId, content])
            if (pendingSubmission?.fingerprint !== fingerprint) {
                const key = Date.now().toString(36) + Math.random().toString(36).slice(2).padEnd(16, '0')
                pendingSubmission = { fingerprint, key }
            }
            const created = await createComment(pictureId.value, content, pendingSubmission.key, parentId)
            pendingSubmission = undefined
            draft.value = ''
            replyTo.value = null
            inputFocused.value = false
            uni.showToast({ title: '已发布' })
            await load(1, created.id)
        } catch {
            // The request client displays mutation errors. Preserve the draft for retry.
        } finally {
            saving.value = false
        }
    }

    async function moderate(item: PictureComment, own: boolean) {
        if (busy.value) return
        saving.value = true
        try {
            const decision = await uni.showModal({
                title: own ? '删除评论' : '举报评论',
                content: own
                    ? item.replies?.length
                        ? '删除后，这条评论和下面的回复将不再显示。'
                        : '确定删除这条评论吗？'
                    : '将这条评论提交给管理员审核？',
                confirmText: own ? '删除' : '举报'
            })
            if (!decision.confirm || !(await ensureLoggedIn())) return
            if (own) {
                await deleteComment(item.id)
                if (replyTo.value?.id === item.id) replyTo.value = null
                await load(1)
            } else {
                await reportComment(item.id)
            }
            uni.showToast({ title: own ? '评论已删除' : '举报已提交', icon: 'success' })
        } catch {
            // Request errors are shown by the shared client.
        } finally {
            saving.value = false
        }
    }

    return {
        threads,
        count,
        current,
        pages,
        error,
        loading,
        saving,
        busy,
        replyTo,
        draft,
        highlighted,
        inputFocused,
        load,
        retry,
        startReply,
        submit,
        moderate
    }
}
