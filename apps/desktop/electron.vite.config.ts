import { resolve } from "node:path";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import { rendererDevServerPort } from "./renderer-dev-server";

export default defineConfig({
    main: {
        plugins: [externalizeDepsPlugin()],
    },
    preload: {
        plugins: [externalizeDepsPlugin()],
    },
    renderer: {
        root: resolve(__dirname, "src/renderer"),
        server: {
            port: rendererDevServerPort,
            strictPort: true,
        },
        build: {
            outDir: resolve(__dirname, "out/renderer"),
            emptyOutDir: true,
        },
    },
});
