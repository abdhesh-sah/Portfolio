import { describe, expect, it, vi } from "vitest";
import type { Response } from "express";
import { parseIntParam } from "./params.js";

function createRes() {
    const res = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
    };
    return res as unknown as Response;
}

describe("parseIntParam", () => {
    it("parses valid positive 32-bit integer IDs", () => {
        const res = createRes();
        expect(parseIntParam(res, "42", "project ID")).toBe(42);
        expect(parseIntParam(res, ["7", "8"], "project ID")).toBe(7);
        expect(res.status).not.toHaveBeenCalled();
    });

    it.each([undefined, "", "abc", "12abc", "-1", "0", "99999999999", "2147483648"])(
        "returns 400 and null for invalid param %s",
        (value) => {
            const res = createRes();
            expect(parseIntParam(res, value, "project ID")).toBeNull();
            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({ success: false, message: "Invalid project ID" });
        },
    );
});
