import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("desktop window defaults", () => {
    it("opens at 1280 x 800 without changing the minimum size", async () => {
        const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

        expect(source).toContain("width: 1280,");
        expect(source).toContain("height: 800,");
        expect(source).toContain("minWidth: 1100,");
        expect(source).toContain("minHeight: 720,");
    });
});
