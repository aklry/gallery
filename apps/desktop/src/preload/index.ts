import { createRequire } from 'node:module'
import type { DesktopBridge } from './types'

const electronPreloadRequire = createRequire(import.meta.url)
const { contextBridge, ipcRenderer } = electronPreloadRequire('electron') as typeof import('electron')

const bridge: DesktopBridge = {
    isDesktop: true,
    selectImages: () => ipcRenderer.invoke('desktop:select-images'),
    readSelectedImage: id => ipcRenderer.invoke('desktop:read-selected-image', id),
    saveImage: input => ipcRenderer.invoke('desktop:save-image', input)
}

contextBridge.exposeInMainWorld('cloudGalleryDesktop', bridge)
