import { describe, expect, it } from 'vitest'
import { isHistoryBackShortcut } from './navigation'

describe('isHistoryBackShortcut', () => {
    it('accepts Alt + Left on key down', () => {
        expect(isHistoryBackShortcut({ type: 'keyDown', key: 'ArrowLeft', alt: true })).toBe(true)
    })

    it('rejects unmodified Left and unrelated key combinations', () => {
        expect(isHistoryBackShortcut({ type: 'keyDown', key: 'ArrowLeft', alt: false })).toBe(false)
        expect(isHistoryBackShortcut({ type: 'keyDown', key: 'ArrowRight', alt: true })).toBe(false)
        expect(isHistoryBackShortcut({ type: 'keyUp', key: 'ArrowLeft', alt: true })).toBe(false)
    })
})
