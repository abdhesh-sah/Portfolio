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

    it("recognizes database connection failures without treating application codes as outages", () => {
        expect(isDatabaseError(new Error("connection refused", { cause: { code: "ECONNREFUSED" } }))).toBe(true);
        expect(isDatabaseError({ code: "ETIMEDOUT" })).toBe(true);
        expect(isDatabaseError(new Error("Connection terminated unexpectedly"))).toBe(true);
        expect(isDatabaseError(new Error("timeout exceeded when trying to connect"))).toBe(true);
        expect(isDatabaseError({ code: "23505" })).toBe(false);
        expect(isDatabaseError({ statusCode: 429 })).toBe(false);
    });
});
