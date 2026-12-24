import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { getHttpErrorStatus } from "../lib/error-classification.js";

const projectService = vi.hoisted(() => ({
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    bulkDelete: vi.fn(),
    bulkUpdateStatus: vi.fn(),
    updateReorder: vi.fn(),
    generateSummary: vi.fn(),
    incrementViewCount: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../services/project.service.js", () => ({ projectService }));
vi.mock("../services/vitals.service.js", () => ({ vitalsService: { getBulkStatus: vi.fn().mockResolvedValue({}) } }));
vi.mock("../auth.js", () => ({
    isAuthenticated: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
    isAdmin: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));
vi.mock("../middleware/cache.js", () => ({
    cachePublic: () => (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));
vi.mock("../lib/audit.js", () => ({ recordAudit: vi.fn() }));
vi.mock("../lib/sync-seed.js", () => ({ syncSeedData: vi.fn() }));
vi.mock("../lib/redis.js", () => ({ redis: null }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { registerProjectRoutes } from "./projects.js";

const app = express();
app.use(express.json());
const router = express.Router();
registerProjectRoutes(router);
app.use("/api/v1", router);
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    void _next;
    res.status(getHttpErrorStatus(err)).json({ message: err instanceof Error ? err.message : "Error" });
});

describe("project routes", () => {
    beforeEach(() => vi.clearAllMocks());

    it("passes pagination and sort query params to projectService.getAll", async () => {
        projectService.getAll.mockResolvedValue([]);
        const res = await request(app).get("/api/v1/projects?sort=views&limit=25&offset=50");
        expect(res.status).toBe(200);
        expect(projectService.getAll).toHaveBeenCalledWith("views", 25, 50);
    });

    it("returns 400 for overflowing project IDs", async () => {
        const res = await request(app).get("/api/v1/projects/99999999999");
        expect(res.status).toBe(400);
    });

    it("returns 404 for hidden projects", async () => {
        projectService.getById.mockResolvedValue({ id: 1, isHidden: true });
        const res = await request(app).get("/api/v1/projects/1");
        expect(res.status).toBe(404);
    });

    it("returns 409 when creating a project with a duplicate slug", async () => {
        const conflict = Object.assign(new Error("A project with this slug already exists"), { status: 409 });
        projectService.create.mockRejectedValue(conflict);

        const res = await request(app).post("/api/v1/projects").send({
            title: "Alpha",
            slug: "alpha",
            description: "Desc",
            imageUrl: "https://example.com/a.png",
            category: "Web",
        });
        expect(res.status).toBe(409);
    });

    it("passes only sent fields when pinning a project", async () => {
        projectService.update.mockResolvedValue({ id: 1, isFlagship: true });
        const res = await request(app).put("/api/v1/projects/1").send({ isFlagship: true });
        expect(res.status).toBe(200);
        expect(projectService.update).toHaveBeenCalledWith(1, { isFlagship: true });
    });

    it("rejects empty {} project update with 400", async () => {
        const res = await request(app).put("/api/v1/projects/1").send({});
        expect(res.status).toBe(400);
    });
});
