import { randomUUID } from 'node:crypto'
import { createWriteStream, promises as fs } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { isAllowedDownloadUrl, parseAllowedHosts } from './security'
import { FileSelectionStore } from './selection-store'

const electronIpcRequire = createRequire(import.meta.url)
const { dialog, ipcMain, net } = electronIpcRequire('electron') as typeof import('electron')

const selections = new FileSelectionStore()
const allowedHosts = parseAllowedHosts(import.meta.env.MAIN_VITE_DOWNLOAD_ALLOWED_HOSTS)

const safeFilename = (name: string) => basename(name).replace(/[\\/:*?"<>|\u0000]/g, '_').slice(0, 120) || 'picture.jpg'

export const clearDesktopSelections = (webContentsId: number) => selections.clearOwner(webContentsId)

export const registerDesktopIpc = () => {
    ipcMain.handle('desktop:select-images', async event => {
        const result = await dialog.showOpenDialog({
            title: '选择图片',
            properties: ['openFile', 'multiSelections'],
            filters: [{ name: '图片', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
        })
        if (result.canceled) return []

        const entries = await Promise.all(
            result.filePaths.map(async path => {
                const metadata = await fs.stat(path)
                return {
                    path,
                    name: basename(path),
                    size: metadata.size,
                    lastModified: metadata.mtimeMs
                }
            })
        )
        return selections.add(event.sender.id, entries)
    })

    ipcMain.handle('desktop:read-selected-image', async (event, id: unknown) => {
        if (typeof id !== 'string') throw new Error('Selected file is unavailable')
        const file = selections.resolve(event.sender.id, id)
        if (!file) throw new Error('Selected file is unavailable')
        return new Uint8Array(await fs.readFile(file.path))
    })

    ipcMain.handle('desktop:save-image', async (_event, input: unknown) => {
        if (!isSaveInput(input) || !isAllowedDownloadUrl(input.url, allowedHosts)) {
            throw new Error('Download URL is not allowed')
        }

        const target = await dialog.showSaveDialog({ defaultPath: safeFilename(input.filename) })
        if (target.canceled || !target.filePath) return { saved: false }

        let temporaryPath: string | undefined
        try {
            temporaryPath = join(dirname(target.filePath), `.${safeFilename(input.filename)}.${randomUUID()}.download`)
            const response = await net.fetch(input.url)
            if (!response.ok || !response.body) throw new Error(`Download failed with ${response.status}`)
            await pipeline(Readable.fromWeb(response.body as never), createWriteStream(temporaryPath, { flags: 'wx' }))
            await fs.rename(temporaryPath, target.filePath)
            return { saved: true }
        } catch (error) {
            if (temporaryPath) await fs.rm(temporaryPath, { force: true })
            console.error('Native image download failed', error)
            throw new Error('Download failed')
        }
    })
}

const isSaveInput = (input: unknown): input is { url: string; filename: string } => {
    if (!input || typeof input !== 'object') return false
    const candidate = input as { url?: unknown; filename?: unknown }
    return typeof candidate.url === 'string' && typeof candidate.filename === 'string'
}
