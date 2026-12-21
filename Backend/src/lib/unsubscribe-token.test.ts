import { describe, it, expect } from "vitest";
import { buildUnsubscribeUrl, verifyUnsubscribeToken } from "./unsubscribe-token.js";

describe("unsubscribe token", () => {
    const url = new URL(buildUnsubscribeUrl("https://api.example.com/", "a@example.com"));
    const token = url.searchParams.get("token")!;

    it("accepts the token for its own email", () => {
        expect(verifyUnsubscribeToken("A@example.com", token)).toBe(true);
    });

    it("rejects another email or a bad token", () => {
        expect(verifyUnsubscribeToken("b@example.com", token)).toBe(false);
        expect(verifyUnsubscribeToken("a@example.com", "bad")).toBe(false);
    });
});
