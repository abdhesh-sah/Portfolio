import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { getNonce, nonceMiddleware } from "./nonce.js";

describe("nonceMiddleware", () => {
    it("generates a base64 nonce, sets header and res.locals, and calls next", () => {
        const req = {} as Request;
        const res = {
            locals: {} as Record<string, unknown>,
            setHeader: vi.fn(),
        } as unknown as Response;
        const next = vi.fn() as unknown as NextFunction;

        nonceMiddleware(req, res, next);

        expect(typeof res.locals.nonce).toBe("string");
        expect((res.locals.nonce as string).length).toBeGreaterThan(0);
        expect(res.setHeader).toHaveBeenCalledWith("X-CSP-Nonce", res.locals.nonce);
        expect(getNonce(res)).toBe(res.locals.nonce);
        expect(next).toHaveBeenCalledOnce();
    });

    it("returns empty string from getNonce when nonce is missing", () => {
        const res = { locals: {} } as unknown as Response;
        expect(getNonce(res)).toBe("");
    });
});
