import { afterEach, describe, expect, it, vi } from "vitest";

const previousBackendRenderUrl = process.env.BACKEND_RENDER_URL;

describe("Render backend URL configuration", () => {
    afterEach(() => {
        if (previousBackendRenderUrl === undefined) {
            delete process.env.BACKEND_RENDER_URL;
        } else {
            process.env.BACKEND_RENDER_URL = previousBackendRenderUrl;
        }
        vi.resetModules();
    });

    it("normalizes Render's host-only value to HTTPS", async () => {
        process.env.BACKEND_RENDER_URL = "portfolio-backend.onrender.com";
        vi.resetModules();

        const { env } = await import("./env.js");

        expect(env.BACKEND_RENDER_URL).toBe("https://portfolio-backend.onrender.com");
    });
});
