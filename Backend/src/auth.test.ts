import { describe, it, expect, vi, beforeEach } from "vitest";

const store = vi.hoisted(() => new Map<string, string>());
vi.mock("./lib/redis.js", () => ({
    redis: {
        get: vi.fn(async (k: string) => store.get(k) ?? null),
        set: vi.fn(async (k: string, v: string) => void store.set(k, v)),
        incr: vi.fn(async (k: string) => {
            const n = parseInt(store.get(k) ?? "0", 10) + 1;
            store.set(k, String(n));
            return n;
        }),
    },
}));
vi.mock("./lib/logger.js", () => ({
    logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { createAccessToken, createRefreshToken, validateRefreshToken, revokeRefreshToken } from "./auth.js";

describe("session versions", () => {
    beforeEach(() => store.clear());

    it("accepts a fresh refresh token", async () => {
        expect(await validateRefreshToken(await createRefreshToken())).toBe(true);
    });

    it("gives refresh tokens a unique JWT ID, even when issued within the same second", async () => {
        const [first, second] = await Promise.all([
            createRefreshToken("shared-family"),
            createRefreshToken("shared-family"),
        ]);
        const firstPayload = JSON.parse(Buffer.from(first.split(".")[1]!, "base64url").toString("utf8"));
        const secondPayload = JSON.parse(Buffer.from(second.split(".")[1]!, "base64url").toString("utf8"));

        expect(first).not.toBe(second);
        expect(firstPayload.jti).toBeTruthy();
        expect(secondPayload.jti).not.toBe(firstPayload.jti);
    });

    it("rejects refresh tokens issued before 'revoke all', even the first time it is used", async () => {
        const old = await createRefreshToken();
        store.set("glob:admin_token_version", "1"); // what the first revoke-all does
        expect(await validateRefreshToken(old)).toBe(false);
        expect(await validateRefreshToken(await createRefreshToken())).toBe(true);
    });

    it("rejects a refresh token that was already used", async () => {
        const token = await createRefreshToken();
        await revokeRefreshToken(token);
        expect(await validateRefreshToken(token)).toBe(false);
    });

    it("does not revoke a token family when an old cookie is reused during rotation grace", async () => {
        const token = await createRefreshToken("shared-family");
        await revokeRefreshToken(token, { rotationGrace: true });

        expect(await validateRefreshToken(token)).toBe(false);
        expect(store.has("refresh_family_revoked:shared-family")).toBe(false);
    });

    it("stamps new access tokens with the current version", async () => {
        store.set("glob:admin_token_version", "3");
        const payload = JSON.parse(Buffer.from((await createAccessToken()).split(".")[1], "base64url").toString());
        expect(payload.v).toBe(3);
    });
});
