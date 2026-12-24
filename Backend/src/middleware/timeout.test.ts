import { EventEmitter } from "node:events";
import type { Request, Response, NextFunction } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/logger.js", () => ({
    logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import { timeoutGuard } from "./timeout.js";

function createRes() {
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
    return res;
}

function runGuard(path: string): number | undefined {
    vi.spyOn(globalThis, "setTimeout");
    const res = createRes();

    timeoutGuard(
        { path, method: "POST", id: "request" } as Request,
        res as unknown as Response,
        vi.fn() as NextFunction,
    );

    const call = vi.mocked(setTimeout).mock.calls[0];
    return call?.[1] as number | undefined;
}

describe("timeout guard", () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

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

    it("sends 503 and sets req.timedout when the timeout elapses before headers are sent", () => {
        vi.useFakeTimers();
        const req = { path: "/api/v1/projects", method: "GET", id: "r1" } as Request;
        const res = createRes();

        timeoutGuard(req, res as unknown as Response, vi.fn() as NextFunction);
        vi.advanceTimersByTime(10_000);

        expect(req.timedout).toBe(true);
        expect(res.status).toHaveBeenCalledWith(503);
        expect(res.json).toHaveBeenCalledWith({
            error: {
                message: "Request timed out. The server took too long to respond.",
                status: 503,
                context: "timeout",
            },
        });
    });

    it("clears timer on finish and marks req.timedout on premature close", () => {
        vi.useFakeTimers();
        const req = { path: "/api/v1/projects", method: "GET", id: "r2" } as Request;
        const res = createRes();

        timeoutGuard(req, res as unknown as Response, vi.fn() as NextFunction);
        res.emit("close");
        expect(req.timedout).toBe(true);

        res.writableEnded = true;
        res.emit("finish");
        vi.advanceTimersByTime(10_000);
        expect(res.status).not.toHaveBeenCalled();
    });
});
