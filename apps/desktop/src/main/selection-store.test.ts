import { describe, expect, it } from 'vitest'
import { FileSelectionStore } from './selection-store'

describe('FileSelectionStore', () => {
    it('binds an opaque file id to its selecting webContents', () => {
        const store = new FileSelectionStore()
        const [item] = store.add(7, [{ path: 'C:/photos/a.png', name: 'a.png', size: 12 }])

        expect(store.resolve(7, item.id)?.path).toBe('C:/photos/a.png')
        expect(store.resolve(8, item.id)).toBeUndefined()
    })

    it('rejects unsupported files and files over 2 MiB', () => {
        const store = new FileSelectionStore()

        expect(store.add(7, [{ path: 'C:/photos/a.gif', name: 'a.gif', size: 12 }])).toEqual([])
        expect(store.add(7, [{ path: 'C:/photos/a.png', name: 'a.png', size: 2 * 1024 * 1024 + 1 }])).toEqual([])
    })

    it('rejects selections over 100 files', () => {
        const store = new FileSelectionStore()
        const files = Array.from({ length: 101 }, (_, index) => ({
            path: `C:/photos/${index}.jpg`,
            name: `${index}.jpg`,
            size: 12
        }))

        expect(store.add(7, files)).toEqual([])
    })

    it('clears entries when their selecting window closes', () => {
        const store = new FileSelectionStore()
        const [item] = store.add(7, [{ path: 'C:/photos/a.webp', name: 'a.webp', size: 12 }])

        store.clearOwner(7)

        expect(store.resolve(7, item.id)).toBeUndefined()
    })
})
