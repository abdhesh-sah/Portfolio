import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/redis.js", () => ({ redis: null }));
vi.mock("../lib/logger.js", () => ({
    logger: { warn: vi.fn(), error: vi.fn() },
}));
vi.mock("../lib/url-validator.js", () => ({
    validateSafeUrl: vi.fn(async () => undefined),
}));

import { vitalsService } from "./vitals.service.js";

describe("VitalsService health checks", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("does not follow redirects after validating a health-check URL", async () => {
        const fetchMock = vi.fn(async () => new Response(null, { status: 302 }));
        vi.stubGlobal("fetch", fetchMock);

        const status = await vitalsService.getHealthStatus("https://public.example");

        expect(status).toBe("down");
        expect(fetchMock).toHaveBeenCalledWith(
            "https://public.example",
            expect.objectContaining({ method: "HEAD", redirect: "manual" }),
        );
    });
});
