import assert from "node:assert/strict";
import test from "node:test";
import sitemap from "./sitemap";

test("includes every public website route", () => {
    const urls = sitemap().map((entry) => entry.url);

    assert.deepEqual(urls, [
        "https://www.yingketuku.cn/",
        "https://www.yingketuku.cn/features/",
        "https://www.yingketuku.cn/guides/",
    ]);
});
