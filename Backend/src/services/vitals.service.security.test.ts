import { afterEach, describe, expect, it, vi } from "vitest";

const fetchSafeUrlMock = vi.hoisted(() => vi.fn());

vi.mock("../lib/redis.js", () => ({ redis: null }));
vi.mock("../lib/logger.js", () => ({
    logger: { warn: vi.fn(), error: vi.fn() },
}));
vi.mock("../lib/safe-fetch.js", () => ({
    fetchSafeUrl: fetchSafeUrlMock,
}));

import { vitalsService } from "./vitals.service.js";

describe("VitalsService health checks", () => {
    afterEach(() => vi.clearAllMocks());

    it("uses fetchSafeUrl (pinned IP) and treats 3xx redirects as up", async () => {
        fetchSafeUrlMock.mockResolvedValueOnce(new Response(null, { status: 302 }));

        const status = await vitalsService.getHealthStatus("https://public.example");

        expect(status).toBe("up");
        expect(fetchSafeUrlMock).toHaveBeenCalledWith(
            "https://public.example",
            expect.objectContaining({ method: "HEAD" }),
        );
    });

    it("returns down when fetchSafeUrl rejects due to SSRF or network error", async () => {
        fetchSafeUrlMock.mockRejectedValueOnce(new Error("SSRF Validation Failed"));

        const status = await vitalsService.getHealthStatus("http://127.0.0.1");

        expect(status).toBe("down");
    });
});
