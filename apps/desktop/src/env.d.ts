interface ImportMetaEnv {
    readonly MAIN_VITE_GALLERY_WEB_URL?: string
    readonly MAIN_VITE_DOWNLOAD_ALLOWED_HOSTS?: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
