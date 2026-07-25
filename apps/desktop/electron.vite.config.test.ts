import { describe, expect, it } from "vitest";
import { rendererDevServerPort } from "./renderer-dev-server";

describe("Electron renderer development server", () => {
    it("uses a port other than the gallery development server default", () => {
        expect(rendererDevServerPort).toBe(5174);
    });
});
