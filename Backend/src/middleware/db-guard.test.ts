import { EventEmitter } from "node:events";
import type { Request, Response } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const breaker = vi.hoisted(() => ({
    isDatabaseAvailable: vi.fn(() => true),
    recordSuccess: vi.fn(),
    recordFailure: vi.fn(),
    getCircuitState: vi.fn(() => "CLOSED"),
}));

vi.mock("../lib/circuit-breaker.js", () => breaker);
vi.mock("../lib/logger.js", () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));

async function runGuard(statusCode: number, databaseFailure = false) {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    const { dbGuard } = await import("./db-guard.js");
    const response = new EventEmitter() as EventEmitter & {
        locals: Record<string, unknown>;
        statusCode: number;
    };
    response.locals = { databaseFailure };
    response.statusCode = statusCode;
    dbGuard(
        { path: "/test", method: "GET", id: "request" } as Request,
        response as unknown as Response,
        vi.fn()
    );
    response.emit("finish");
}

describe("database guard", () => {
    beforeEach(() => vi.clearAllMocks());
    afterEach(() => vi.unstubAllEnvs());

    it("does not count unrelated 5xx responses as database failures", async () => {
        await runGuard(500);
        expect(breaker.recordFailure).not.toHaveBeenCalled();
    });

    it("counts database errors and resets the breaker after a successful response", async () => {
        await runGuard(500, true);
        expect(breaker.recordFailure).toHaveBeenCalledOnce();

        await runGuard(204);
        expect(breaker.recordSuccess).toHaveBeenCalledOnce();
    });

    it("does not treat bad input or rate-limit responses as success probes", async () => {
        await runGuard(400);
        await runGuard(429);
        expect(breaker.recordSuccess).not.toHaveBeenCalled();
        expect(breaker.recordFailure).not.toHaveBeenCalled();
    });
});
