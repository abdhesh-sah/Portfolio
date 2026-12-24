import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { validateBody } from "./validate.js";

describe("validateBody", () => {
    const schema = z.object({ name: z.string().min(1) });

    it("parses valid bodies and calls next", async () => {
        const req = { body: { name: "Ada" } } as Request;
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
        const next = vi.fn() as unknown as NextFunction;

        await validateBody(schema)(req, res, next);
        expect(next).toHaveBeenCalledOnce();
        expect(req.body).toEqual({ name: "Ada" });
    });

    it("returns 400 with field errors on ZodError", async () => {
        const req = { body: { name: "" } } as Request;
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
        const next = vi.fn() as unknown as NextFunction;

        await validateBody(schema)(req, res, next);
        expect(next).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
                message: "Validation failed",
                errors: expect.arrayContaining([expect.objectContaining({ path: "name" })]),
            }),
        );
    });
});
