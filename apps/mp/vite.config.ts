import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import Components from '@uni-helper/vite-plugin-uni-components'
import { WotResolver } from '@uni-helper/vite-plugin-uni-components/resolvers'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        Components({
            resolvers: [WotResolver()],
            dts: false
        }),
        uni()
    ],
    resolve: {
        alias: {
            // uni preserves symlinks, so resolve md5 at its pnpm location to bundle its dependencies.
            md5: createRequire(import.meta.url).resolve('md5'),
            '@': fileURLToPath(new URL('./src', import.meta.url)),
            '@/styles': fileURLToPath(new URL('./src/styles', import.meta.url)),
            '@/components': fileURLToPath(new URL('./src/components', import.meta.url)),
            '@/services': fileURLToPath(new URL('./src/services', import.meta.url)),
            '@/utils': fileURLToPath(new URL('./src/utils', import.meta.url)),
            '@/api': fileURLToPath(new URL('./src/api', import.meta.url))
        }
    }
})
