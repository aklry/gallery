import { describe, expect, it, vi } from "vitest";
import { loadGalleryUrl } from "./window-loading";

describe("loadGalleryUrl", () => {
    it("loads the local fallback when the remote gallery URL fails", async () => {
        const loadUrl = vi.fn().mockRejectedValue(new Error("ERR_FAILED"));
        const loadFallback = vi.fn().mockResolvedValue(undefined);

        await loadGalleryUrl(loadUrl, loadFallback);

        expect(loadFallback).toHaveBeenCalledOnce();
    });

    it("does not load the fallback after a successful remote load", async () => {
        const loadUrl = vi.fn().mockResolvedValue(undefined);
        const loadFallback = vi.fn().mockResolvedValue(undefined);

        await loadGalleryUrl(loadUrl, loadFallback);

        expect(loadFallback).not.toHaveBeenCalled();
    });
});
