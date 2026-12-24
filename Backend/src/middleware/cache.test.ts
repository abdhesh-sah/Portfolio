import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { cachePublic } from "./cache.js";

describe("cachePublic", () => {
    it("sets public Cache-Control header on unauthenticated GET requests", () => {
        const req = { method: "GET", cookies: {}, headers: {} } as unknown as Request;
        const res = { set: vi.fn() } as unknown as Response;
        const next = vi.fn() as unknown as NextFunction;

        cachePublic(600)(req, res, next);

        expect(res.set).toHaveBeenCalledWith("Cache-Control", "public, max-age=600, stale-while-revalidate=60");
        expect(next).toHaveBeenCalledOnce();
    });

    it("skips Cache-Control for non-GET requests", () => {
        const req = { method: "POST", cookies: {}, headers: {} } as unknown as Request;
        const res = { set: vi.fn() } as unknown as Response;
        const next = vi.fn() as unknown as NextFunction;

        cachePublic()(req, res, next);

        expect(res.set).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledOnce();
    });

    it("skips Cache-Control when auth_token cookie or Authorization header is present", () => {
        const next = vi.fn() as unknown as NextFunction;
        const res = { set: vi.fn() } as unknown as Response;

        cachePublic()({ method: "GET", cookies: { auth_token: "jwt" }, headers: {} } as unknown as Request, res, next);
        cachePublic()({ method: "GET", cookies: {}, headers: { authorization: "Bearer x" } } as unknown as Request, res, next);

        expect(res.set).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledTimes(2);
    });
});
