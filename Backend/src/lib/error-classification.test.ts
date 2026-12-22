import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { getHttpErrorStatus, isDatabaseError } from "./error-classification.js";

describe("error classification", () => {
    it("maps Zod validation errors to HTTP 400", () => {
        expect(getHttpErrorStatus(new ZodError([]))).toBe(400);
    });

    it("preserves explicit HTTP statuses and defaults other errors to 500", () => {
        expect(getHttpErrorStatus({ statusCode: 404 })).toBe(404);
        expect(getHttpErrorStatus(new Error("unexpected"))).toBe(500);
    });

    it("recognizes PostgreSQL errors through wrapped causes", () => {
        expect(isDatabaseError(new Error("query failed", { cause: { code: "57P01" } }))).toBe(true);
        expect(isDatabaseError(new Error("application failure"))).toBe(false);
    });
});
