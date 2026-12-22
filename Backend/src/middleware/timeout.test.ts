import { EventEmitter } from "node:events";
import type { Request, Response, NextFunction } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { timeoutGuard } from "./timeout.js";

function runGuard(path: string): number | undefined {
    vi.spyOn(globalThis, "setTimeout");
    const res = new EventEmitter() as EventEmitter & {
        headersSent: boolean;
        writableEnded: boolean;
        status: ReturnType<typeof vi.fn>;
        json: ReturnType<typeof vi.fn>;
    };
    res.headersSent = false;
    res.writableEnded = false;
    res.status = vi.fn().mockReturnThis();
    res.json = vi.fn();

    timeoutGuard(
        { path, method: "POST", id: "request" } as Request,
        res as unknown as Response,
        vi.fn() as NextFunction,
    );

    const call = vi.mocked(setTimeout).mock.calls[0];
    return call?.[1] as number | undefined;
}

describe("timeout guard", () => {
    afterEach(() => vi.restoreAllMocks());

    it("uses a 60-second timeout for slow AI routes", () => {
        expect(runGuard("/api/v1/chat")).toBe(60_000);
        vi.restoreAllMocks();
        expect(runGuard("/api/v1/cover-letter")).toBe(60_000);
        vi.restoreAllMocks();
        expect(runGuard("/api/v1/admin/optimize-images/item")).toBe(60_000);
    });

    it("uses the 10-second timeout for normal routes", () => {
        expect(runGuard("/api/v1/projects")).toBe(10_000);
    });
});
