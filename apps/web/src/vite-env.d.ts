/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_APP_ALIYUN_CAPTCHA_SCENE_ID?: string
    readonly VITE_APP_ALIYUN_CAPTCHA_PREFIX?: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}

interface Window {
    cloudGalleryDesktop?: import('./platform/desktop').DesktopBridge
}

declare module '*.vue' {
    import type { DefineComponent } from 'vue'
    const component: DefineComponent<{}, {}, any>
    export default component
}
