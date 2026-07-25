import { randomUUID } from 'node:crypto'
import { extname } from 'node:path'
import type { DesktopSelectedImage } from '../preload/types'

const MAX_SELECTION_COUNT = 100
const MAX_FILE_SIZE = 2 * 1024 * 1024

type SelectionInput = {
    path: string
    name: string
    size: number
    lastModified?: number
}

type SelectionEntry = SelectionInput & {
    id: string
    ownerWebContentsId: number
    mimeType: DesktopSelectedImage['mimeType']
    lastModified: number
}

const mimeTypeForName = (name: string): DesktopSelectedImage['mimeType'] | undefined => {
    switch (extname(name).toLowerCase()) {
        case '.jpg':
        case '.jpeg':
            return 'image/jpeg'
        case '.png':
            return 'image/png'
        case '.webp':
            return 'image/webp'
        default:
            return undefined
    }
}

export class FileSelectionStore {
    private readonly entries = new Map<string, SelectionEntry>()

    add(ownerWebContentsId: number, files: SelectionInput[]): DesktopSelectedImage[] {
        if (files.length > MAX_SELECTION_COUNT) return []

        return files.flatMap(file => {
            const mimeType = mimeTypeForName(file.name)
            if (!mimeType || file.size > MAX_FILE_SIZE || file.size < 0) return []

            const entry: SelectionEntry = {
                ...file,
                id: randomUUID(),
                ownerWebContentsId,
                mimeType,
                lastModified: file.lastModified ?? Date.now()
            }
            this.entries.set(entry.id, entry)
            return [this.toSelectedImage(entry)]
        })
    }

    resolve(ownerWebContentsId: number, id: string) {
        const entry = this.entries.get(id)
        return entry?.ownerWebContentsId === ownerWebContentsId ? entry : undefined
    }

    clearOwner(ownerWebContentsId: number) {
        for (const [id, entry] of this.entries) {
            if (entry.ownerWebContentsId === ownerWebContentsId) this.entries.delete(id)
        }
    }

    private toSelectedImage(entry: SelectionEntry): DesktopSelectedImage {
        return {
            id: entry.id,
            name: entry.name,
            size: entry.size,
            mimeType: entry.mimeType,
            lastModified: entry.lastModified
        }
    }
}
