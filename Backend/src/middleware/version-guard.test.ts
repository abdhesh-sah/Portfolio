import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";

vi.mock("../lib/logger.js", () => ({
    logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

import { versionGuard } from "./version-guard.js";

describe("versionGuard", () => {
    it("allows /v1 and /v1/* routes", () => {
        for (const path of ["/v1", "/v1/projects", "/v1/debug-sentry"]) {
            const next = vi.fn() as unknown as NextFunction;
            const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
            versionGuard({ path, originalUrl: `/api${path}`, id: "1" } as Request, res, next);
            expect(next).toHaveBeenCalledOnce();
        }
    });

    it("blocks unsupported API versions with 404", () => {
        const next = vi.fn() as unknown as NextFunction;
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;

        versionGuard({ path: "/v2/projects", originalUrl: "/api/v2/projects", id: "1" } as Request, res, next);

        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({
            error: {
                message: "Unsupported API version or route: /api/v2/projects. Only v1 is currently supported.",
                status: 404,
            },
        });
    });
});
