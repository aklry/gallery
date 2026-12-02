import { watch, type ObjectDirective, type Ref } from 'vue'
import { recordHomeExposures } from '@/api/picture'

// Register cards as Vue mounts or reuses them. Each feed gets its own exposure history.
export function useHomeExposures(container: Ref<HTMLElement | null>, activeFeed: Ref<string | undefined>) {
    const cards = new Map<HTMLElement, string>()
    let observer: IntersectionObserver | undefined
    let observe: ((card: HTMLElement, id: string) => void) | undefined

    const register = (card: HTMLElement, id: string) => {
        if (cards.get(card) === id) return
        if (cards.has(card)) observer?.unobserve(card)
        cards.set(card, id)
        observe?.(card, id)
    }
    const directive: ObjectDirective<HTMLElement, string> = {
        mounted: (card, binding) => register(card, binding.value),
        updated: (card, binding) => register(card, binding.value),
        unmounted(card) {
            observer?.unobserve(card)
            cards.delete(card)
        }
    }

    watch(
        [activeFeed, container],
        ([feed, root], _, onCleanup) => {
            if (!feed || !root || typeof IntersectionObserver === 'undefined') return
            const sent = new Set<string>()
            const timers = new Set<ReturnType<typeof setTimeout>>()
            let active = true
            const current = new IntersectionObserver(
                entries => {
                    if (!active || document.hidden) return
                    const pending: string[] = []
                    for (const entry of entries) {
                        const card = entry.target as HTMLElement
                        const id = cards.get(card)
                        if (!id || entry.intersectionRatio < 0.25 || sent.has(id)) continue
                        sent.add(id)
                        current.unobserve(card)
                        pending.push(id)
                    }
                    for (let i = 0; i < pending.length; i += 20) {
                        const batch = pending.slice(i, i + 20)
                        void recordHomeExposures(feed, batch).catch(() => {
                            if (!active) return
                            const timer = setTimeout(() => {
                                timers.delete(timer)
                                const failed = new Set(batch)
                                failed.forEach(id => sent.delete(id))
                                for (const [card, id] of cards) {
                                    if (failed.has(id)) observe?.(card, id)
                                }
                            }, 5000)
                            timers.add(timer)
                        })
                    }
                },
                { root, threshold: 0.25 }
            )
            observer = current
            observe = (card, id) => {
                if (!sent.has(id) && !document.hidden) current.observe(card)
            }
            const syncVisibility = () => {
                current.disconnect()
                if (!document.hidden) cards.forEach((id, card) => observe?.(card, id))
            }
            syncVisibility()
            document.addEventListener('visibilitychange', syncVisibility)
            onCleanup(() => {
                active = false
                timers.forEach(timer => clearTimeout(timer))
                document.removeEventListener('visibilitychange', syncVisibility)
                current.disconnect()
                observer = undefined
                observe = undefined
            })
        },
        { flush: 'post', immediate: true }
    )
    return directive
}
