export type DesktopSelectedImage = {
    id: string
    name: string
    size: number
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
    lastModified: number
}

export type DesktopBridge = {
    readonly isDesktop: true
    selectImages: () => Promise<DesktopSelectedImage[]>
    readSelectedImage: (id: string) => Promise<Uint8Array>
    saveImage: (input: { url: string; filename: string }) => Promise<{ saved: boolean }>
}

export const getDesktopBridge = () => {
    if (typeof window === 'undefined') return undefined
    return window.cloudGalleryDesktop
}

export const isDesktopRuntime = () => getDesktopBridge()?.isDesktop === true

export const savePictureInDesktop = async (input: { url: string; filename: string }) => {
    const bridge = getDesktopBridge()
    if (!bridge?.isDesktop) return { saved: false }
    return bridge.saveImage(input)
}
