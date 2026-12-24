import { describe, expect, it, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { csrfProtection, generateCsrfToken } from "./csrf.js";

function createReq(overrides: Partial<Request> = {}): Request {
    return {
        method: "POST",
        path: "/projects",
        cookies: {},
        headers: {},
        ...overrides,
    } as unknown as Request;
}

function createRes() {
    const res = {
        statusCode: 200,
        body: undefined as unknown,
        status: vi.fn((code: number) => {
            res.statusCode = code;
            return res;
        }),
        json: vi.fn((payload: unknown) => {
            res.body = payload;
            return res;
        }),
    };
    return res as unknown as Response & { statusCode: number; body: unknown };
}

describe("csrfProtection", () => {
    it("generates 64-char hex CSRF tokens", () => {
        const token = generateCsrfToken();
        expect(token).toMatch(/^[0-9a-f]{64}$/);
    });

    it.each(["GET", "HEAD", "OPTIONS"])("allows safe %s requests without CSRF token", (method) => {
        const next = vi.fn() as unknown as NextFunction;
        csrfProtection(createReq({ method, cookies: { auth_token: "jwt" } }), createRes(), next);
        expect(next).toHaveBeenCalledOnce();
    });

    it.each([
        "/auth/login",
        "/auth/refresh",
        "/auth/logout",
        "/unsubscribe",
        "/analytics/track",
        "/analytics/vitals",
    ])("exempts %s from CSRF validation", (path) => {
        const next = vi.fn() as unknown as NextFunction;
        csrfProtection(createReq({ path, cookies: { auth_token: "jwt" } }), createRes(), next);
        expect(next).toHaveBeenCalledOnce();
    });

    it("allows unauthenticated POST requests without CSRF token", () => {
        const next = vi.fn() as unknown as NextFunction;
        csrfProtection(createReq({ cookies: {} }), createRes(), next);
        expect(next).toHaveBeenCalledOnce();
    });

    it("rejects authenticated POST requests missing cookie or header token", () => {
        const res = createRes();
        const next = vi.fn() as unknown as NextFunction;
        csrfProtection(createReq({ cookies: { auth_token: "jwt" } }), res, next);
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(403);
    });

    it("rejects mismatched CSRF tokens", () => {
        const res = createRes();
        const next = vi.fn() as unknown as NextFunction;
        csrfProtection(
            createReq({
                cookies: { auth_token: "jwt", csrf_token: "a".repeat(64) },
                headers: { "x-csrf-token": "b".repeat(64) },
            }),
            res,
            next,
        );
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(403);
    });

    it("allows authenticated POST requests with matching CSRF tokens", () => {
        const token = generateCsrfToken();
        const res = createRes();
        const next = vi.fn() as unknown as NextFunction;
        csrfProtection(
            createReq({
                cookies: { auth_token: "jwt", csrf_token: token },
                headers: { "x-csrf-token": token },
            }),
            res,
            next,
        );
        expect(next).toHaveBeenCalledOnce();
    });
});
