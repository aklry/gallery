import { onBeforeUnmount, watch, type Ref } from 'vue'
import { recordHomeExposures } from '@/api/picture'

// Count a card once per visit when at least 25% is visible in a foreground tab.
export function useHomeExposures(container: Ref<HTMLElement | null>, activeFeed: Ref<string | undefined>) {
    let observer: IntersectionObserver | undefined
    const observeCards = () => {
        if (!observer || document.hidden) return
        container.value?.querySelectorAll('[data-picture-id]').forEach(card => observer!.observe(card))
    }

    watch(
        [activeFeed, container],
        ([feed, root], _, onCleanup) => {
            if (!feed || !root || typeof IntersectionObserver === 'undefined') return
            const sent = new Set<string>()
            let active = true
            const current = new IntersectionObserver(
                entries => {
                    if (!active || document.hidden) return
                    const ids: string[] = []
                    for (const entry of entries) {
                        const id = (entry.target as HTMLElement).dataset.pictureId
                        if (entry.intersectionRatio >= 0.25 && id && !sent.has(id)) {
                            ids.push(id)
                            sent.add(id)
                            current.unobserve(entry.target)
                        }
                    }
                    for (let i = 0; i < ids.length; i += 20) {
                        const batch = ids.slice(i, i + 20)
                        void recordHomeExposures(feed, batch).catch(() => batch.forEach(id => sent.delete(id)))
                    }
                },
                { root, threshold: 0.25 }
            )
            observer = current
            observeCards()
            onCleanup(() => {
                active = false
                current.disconnect()
                observer = undefined
            })
        },
        { flush: 'post', immediate: true }
    )

    const visibilityChanged = () => {
        observer?.disconnect()
        observeCards()
    }
    document.addEventListener('visibilitychange', visibilityChanged)
    onBeforeUnmount(() => document.removeEventListener('visibilitychange', visibilityChanged))
    return observeCards
}
