type Load = () => Promise<void>;

export const loadGalleryUrl = async (loadUrl: Load, loadFallback: Load) => {
    try {
        await loadUrl();
    } catch {
        await loadFallback();
    }
};
