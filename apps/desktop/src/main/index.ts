import { createRequire } from "node:module";
import { join } from "node:path";
import { clearDesktopSelections, registerDesktopIpc } from "./ipc";
import { isHistoryBackShortcut } from "./navigation";
import { isAllowedNavigation } from "./security";
import { resolveGalleryUrl } from "./runtime-url";
import { loadGalleryUrl } from "./window-loading";

const electronMainRequire = createRequire(import.meta.url);
const { app, BrowserWindow, Menu, shell } = electronMainRequire(
    "electron",
) as typeof import("electron");

const productionUrl = import.meta.env.MAIN_VITE_GALLERY_WEB_URL;

const openExternalIfSafe = (target: string) => {
    try {
        const url = new URL(target);
        if (url.protocol === "https:") void shell.openExternal(url.toString());
    } catch {
        // Invalid links are intentionally ignored.
    }
};

const createWindow = async () => {
    const galleryUrl = resolveGalleryUrl(
        productionUrl,
        process.env.ELECTRON_RENDERER_URL,
    );
    if (!galleryUrl) throw new Error("MAIN_VITE_GALLERY_WEB_URL is required");

    const window = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 1100,
        minHeight: 720,
        show: false,
        webPreferences: {
            preload: join(__dirname, "../preload/index.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            webSecurity: true,
            allowRunningInsecureContent: false,
        },
    });
    const webContents = window.webContents;
    const webContentsId = webContents.id;

    webContents.setWindowOpenHandler(({ url }) => {
        openExternalIfSafe(url);
        return { action: "deny" };
    });
    webContents.on("will-navigate", (event, url) => {
        if (!isAllowedNavigation(url, galleryUrl)) {
            event.preventDefault();
            openExternalIfSafe(url);
        }
    });
    webContents.on("before-input-event", (event, input) => {
        if (isHistoryBackShortcut(input) && webContents.canGoBack()) {
            event.preventDefault();
            webContents.goBack();
        }
    });
    webContents.once("destroyed", () => clearDesktopSelections(webContentsId));
    window.once("ready-to-show", () => window.show());
    await loadGalleryUrl(
        () => window.loadURL(galleryUrl),
        () => window.loadFile(join(__dirname, "../renderer/index.html")),
    );
};

app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    registerDesktopIpc();
    await createWindow();
    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) void createWindow();
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});
