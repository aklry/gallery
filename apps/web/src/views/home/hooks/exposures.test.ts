import { createApp, h, nextTick, ref, withDirectives } from 'vue'
import { expect, it, vi } from 'vitest'
import { recordHomeExposures } from '@/api/picture'
import { useHomeExposures } from './exposures'

vi.mock('@/api/picture', () => ({ recordHomeExposures: vi.fn() }))

it('registers only appended cards and re-observes failed exposures after a delay', async () => {
    vi.useFakeTimers()
    const observe = vi.fn()
    let notify: IntersectionObserverCallback
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            constructor(callback: IntersectionObserverCallback) {
                notify = callback
            }
            observe = observe
            unobserve = vi.fn()
            disconnect = vi.fn()
        }
    )
    const ids = ref(['first'])
    const app = createApp({
        setup() {
            const root = ref<HTMLElement | null>(null)
            const directive = useHomeExposures(root, ref('feed'))
            return () =>
                h(
                    'div',
                    { ref: root },
                    ids.value.map(id => withDirectives(h('div', { key: id }), [[directive, id]]))
                )
        }
    })
    try {
        const host = document.createElement('div')
        app.mount(host)
        await nextTick()
        expect(observe).toHaveBeenCalledTimes(1)
        const first = observe.mock.calls[0][0]
        vi.mocked(recordHomeExposures).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
        const visible = [{ target: first, intersectionRatio: 0.5 }] as IntersectionObserverEntry[]
        notify!(visible, {} as IntersectionObserver)
        await Promise.resolve()
        ids.value.push('second')
        await nextTick()
        expect(observe).toHaveBeenCalledTimes(2)
        expect(observe.mock.calls[1][0]).not.toBe(first)
        await vi.advanceTimersByTimeAsync(5000)
        expect(observe).toHaveBeenCalledTimes(3)
        expect(observe).toHaveBeenLastCalledWith(first)
        notify!(visible, {} as IntersectionObserver)
        notify!(visible, {} as IntersectionObserver)
        expect(recordHomeExposures).toHaveBeenCalledTimes(2)
        expect(recordHomeExposures).toHaveBeenLastCalledWith('feed', ['first'])
    } finally {
        app.unmount()
        vi.unstubAllGlobals()
        vi.useRealTimers()
    }
})
