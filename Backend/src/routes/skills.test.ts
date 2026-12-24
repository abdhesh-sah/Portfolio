import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { getHttpErrorStatus } from "../lib/error-classification.js";

const skillService = vi.hoisted(() => ({
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    bulkDelete: vi.fn(),
    endorse: vi.fn(),
}));
const skillConnectionService = vi.hoisted(() => ({
    getAll: vi.fn(),
}));

vi.mock("../services/skill.service.js", () => ({ skillService }));
vi.mock("../services/skill-connection.service.js", () => ({ skillConnectionService }));
vi.mock("../auth.js", () => ({
    isAuthenticated: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));
vi.mock("../middleware/cache.js", () => ({
    cachePublic: () => (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));
vi.mock("../lib/audit.js", () => ({ recordAudit: vi.fn() }));
vi.mock("../lib/sync-seed.js", () => ({ syncSeedData: vi.fn() }));
vi.mock("../lib/rate-limit.js", () => ({
    guestbookLimiter: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));

import { registerSkillRoutes } from "./skills.js";

const app = express();
app.use(express.json());
const router = express.Router();
registerSkillRoutes(router);
app.use("/api/v1", router);
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    void _next;
    res.status(getHttpErrorStatus(err)).json({ message: err instanceof Error ? err.message : "Error" });
});

describe("skill routes", () => {
    beforeEach(() => vi.clearAllMocks());

    it("endorses an existing skill", async () => {
        skillService.endorse.mockResolvedValue({ id: 3, name: "TypeScript", endorsements: 5 });
        const res = await request(app).post("/api/v1/skills/3/endorse");
        expect(res.status).toBe(200);
        expect(res.body.data.endorsements).toBe(5);
    });

    it("returns 404 when endorsing a nonexistent skill", async () => {
        skillService.endorse.mockRejectedValue(new Error("Skill with id 999 not found"));
        const res = await request(app).post("/api/v1/skills/999/endorse");
        expect(res.status).toBe(404);
    });

    it("passes only sent fields on PUT /skills/:id", async () => {
        skillService.update.mockResolvedValue({ id: 3, mastery: 95 });
        const res = await request(app).put("/api/v1/skills/3").send({ mastery: 95 });
        expect(res.status).toBe(200);
        expect(skillService.update).toHaveBeenCalledWith(3, { mastery: 95 });
    });

    it("rejects empty {} skill update with 400", async () => {
        const res = await request(app).put("/api/v1/skills/3").send({});
        expect(res.status).toBe(400);
    });
});
