import { createApp, h } from 'vue'
import { it, vi, expect } from 'vitest'
import { useGenerateImageByAi } from './useGenerateImage'
import {
    pictureControllerGenerateImageV1,
    pictureControllerGetGenerateImageTaskByReferenceV1,
    pictureControllerGetGenerateImageTaskV1
} from '@/api/picture'

vi.mock('@/api/picture', () => ({
    pictureControllerGenerateImageV1: vi.fn(),
    pictureControllerGetGenerateImageTaskByReferenceV1: vi.fn(),
    pictureControllerGetGenerateImageTaskV1: vi.fn()
}))
vi.mock('ant-design-vue', () => ({ message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))

it.each(['text', 'image'] as const)(
    'keeps the original %s result and inputs until regeneration succeeds',
    async mode => {
        vi.useFakeTimers()
        vi.clearAllMocks()
        let editor!: ReturnType<typeof useGenerateImageByAi>
        const app = createApp({
            setup() {
                editor = useGenerateImageByAi()
                return () => h('div')
            }
        })
        app.mount(document.createElement('div'))
        try {
            const task = { code: 1, data: { output: { task_id: 'fixture' } } } as API.AiGenerateImageCreateTaskVo
            vi.mocked(pictureControllerGetGenerateImageTaskByReferenceV1).mockResolvedValue(task)
            vi.mocked(pictureControllerGetGenerateImageTaskV1).mockResolvedValue(task)
            const result = (status: string, url?: string) =>
                ({
                    code: 1,
                    data: { output: { task_status: status, results: url ? [{ url }] : [] } }
                }) as API.AiGenerateImageSuccessVo
            vi.mocked(pictureControllerGenerateImageV1)
                .mockResolvedValueOnce(result('SUCCEEDED', 'first.png'))
                .mockResolvedValueOnce(result('FAILED'))
                .mockResolvedValueOnce(result('RUNNING'))
                .mockResolvedValueOnce(result('SUCCEEDED', 'second.png'))
            const reference = new File(['fixture'], 'sunset.png', { type: 'image/png' })
            editor.generateMode.value = mode
            editor.referenceImageFile.value = reference
            editor.text.value = '日落'
            await editor.handleGenerateImageTaskByAi()
            await vi.advanceTimersByTimeAsync(3000)
            expect(editor.showEditor.value).toBe(false)
            editor.editingResult.value = true
            expect(editor.text.value).toBe('日落')
            editor.text.value = '天空多留白'
            await editor.handleGenerateImageTaskByAi()
            await editor.handleGenerateImageTaskByAi()
            await vi.advanceTimersByTimeAsync(3000)
            expect(editor.imageUrl.value).toBe('first.png')
            expect(editor.showEditor.value).toBe(true)
            expect(editor.loading.value).toBe(false)
            await editor.handleGenerateImageTaskByAi()
            await vi.advanceTimersByTimeAsync(3000)
            expect(editor.imageUrl.value).toBe('first.png')
            await vi.advanceTimersByTimeAsync(3000)
            expect(editor.imageUrl.value).toBe('second.png')
            expect(editor.showEditor.value).toBe(false)
            if (mode === 'image') {
                expect(pictureControllerGetGenerateImageTaskByReferenceV1).toHaveBeenCalledTimes(3)
                expect(pictureControllerGetGenerateImageTaskByReferenceV1).toHaveBeenLastCalledWith(
                    { prompt: '天空多留白' },
                    reference
                )
            } else {
                expect(pictureControllerGetGenerateImageTaskV1).toHaveBeenCalledTimes(3)
                expect(pictureControllerGetGenerateImageTaskV1).toHaveBeenLastCalledWith({ text: '天空多留白' })
            }
        } finally {
            app.unmount()
            vi.useRealTimers()
        }
    }
)
