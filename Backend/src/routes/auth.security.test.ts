import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

const fake = vi.hoisted(() => {
    const values = new Map<string, string>();
    return {
        values,
        redis: {
            get: vi.fn(async (key: string) => values.get(key) ?? null),
            set: vi.fn(async (key: string, value: string) => {
                values.set(key, value);
                return "OK";
            }),
            incr: vi.fn(async (key: string) => {
                const count = Number(values.get(key) ?? "0") + 1;
                values.set(key, String(count));
                return count;
            }),
            expire: vi.fn(async () => 1),
            del: vi.fn(async (...keys: string[]) => {
                keys.forEach(key => values.delete(key));
                return keys.length;
            }),
        },
    };
});

vi.mock("../env.js", () => ({
    env: {
        NODE_ENV: "development",
        ADMIN_EMAIL: "admin@example.com",
        ADMIN_PASSWORD: "correct-password",
    },
}));
vi.mock("../lib/redis.js", () => ({ redis: fake.redis }));
vi.mock("../lib/logger.js", () => ({
    logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
vi.mock("../lib/audit.js", () => ({ recordAudit: vi.fn() }));
vi.mock("../lib/is-prod.js", () => ({ getIsProd: () => false }));
vi.mock("../middleware/csrf.js", () => ({ generateCsrfToken: () => "csrf-token" }));
vi.mock("../lib/rate-limit.js", () => ({
    authLimiter: (_req: express.Request, _res: express.Response, next: express.NextFunction) => {
        void _req;
        void _res;
        next();
    },
}));
vi.mock("../auth.js", () => ({
    createAccessToken: vi.fn(async () => "access-token"),
    createRefreshToken: vi.fn(async () => "refresh-token"),
    validateRefreshToken: vi.fn(async () => false),
    revokeRefreshToken: vi.fn(async () => undefined),
    revokeToken: vi.fn(async () => undefined),
    isAuthenticated: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
    extractToken: vi.fn(() => null),
}));

import { authRoutes } from "./auth.js";

const app = express();
app.set("trust proxy", true);
app.use(express.json());
app.use("/api/v1/auth", authRoutes);

describe("admin login lockout", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        fake.values.clear();
    });

    it("locks out only the IP that made repeated bad attempts", async () => {
        for (let attempt = 0; attempt < 5; attempt++) {
            const response = await request(app)
                .post("/api/v1/auth/login")
                .set("X-Forwarded-For", "192.0.2.10")
                .send({ email: "admin@example.com", password: "wrong-password" });
            expect(response.status).toBe(401);
        }

        const blockedIp = await request(app)
            .post("/api/v1/auth/login")
            .set("X-Forwarded-For", "192.0.2.10")
            .send({ email: "admin@example.com", password: "correct-password" });
        const otherIp = await request(app)
            .post("/api/v1/auth/login")
            .set("X-Forwarded-For", "192.0.2.11")
            .send({ email: "admin@example.com", password: "correct-password" });

        expect(blockedIp.status).toBe(423);
        expect(otherIp.status).toBe(200);
    });
});
