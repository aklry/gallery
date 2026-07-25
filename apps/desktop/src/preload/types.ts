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
