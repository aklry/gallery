import assert from "node:assert/strict";
import test from "node:test";
import { getDesktopDownloadUrl, getGalleryUrl, getSiteUrl, siteNavigation } from "./site";

test("uses public environment URLs and safe defaults", () => {
    assert.equal(
        getSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://www.yingketuku.cn/" }),
        "https://www.yingketuku.cn",
    );
    assert.equal(getGalleryUrl({}), "https://yingketuku.cn");
    assert.equal(getDesktopDownloadUrl({}), null);
});

test("does not expose a download item in the header navigation", () => {
    assert.deepEqual(siteNavigation.map((item) => item.label), ["功能", "使用场景", "帮助"]);
});
