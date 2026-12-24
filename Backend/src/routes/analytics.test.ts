import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

const analyticsService = vi.hoisted(() => ({
    logEvent: vi.fn(),
    logVital: vi.fn(),
    getSummary: vi.fn(),
    getVitalsSummary: vi.fn(),
}));
const projectService = vi.hoisted(() => ({
    getById: vi.fn(),
}));

vi.mock("../services/analytics.service.js", () => ({ analyticsService }));
vi.mock("../services/project.service.js", () => ({ projectService }));
vi.mock("../auth.js", () => ({
    isAuthenticated: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));

import { registerAnalyticsRoutes } from "./analytics.js";

const app = express();
app.use(express.json());
const router = express.Router();
registerAnalyticsRoutes(router);
app.use("/api/v1", router);

describe("analytics routes", () => {
    beforeEach(() => vi.clearAllMocks());

    it("returns 400 when tracking a project_view for a nonexistent project", async () => {
        projectService.getById.mockResolvedValue(null);
        const res = await request(app)
            .post("/api/v1/analytics/track")
            .set("User-Agent", "Mozilla/5.0")
            .send({ type: "project_view", targetId: 999, path: "/project/999" });

        expect(res.status).toBe(400);
        expect(analyticsService.logEvent).not.toHaveBeenCalled();
    });

    it("returns 400 when tracking a project_view for a hidden project", async () => {
        projectService.getById.mockResolvedValue({ id: 2, isHidden: true });
        const res = await request(app)
            .post("/api/v1/analytics/track")
            .set("User-Agent", "Mozilla/5.0")
            .send({ type: "project_view", targetId: 2, path: "/project/2" });

        expect(res.status).toBe(400);
        expect(analyticsService.logEvent).not.toHaveBeenCalled();
    });

    it("logs project_view for an existing visible project", async () => {
        projectService.getById.mockResolvedValue({ id: 2, isHidden: false });
        analyticsService.logEvent.mockResolvedValue({ id: 1, type: "project_view", targetId: 2 });

        const res = await request(app)
            .post("/api/v1/analytics/track")
            .set("User-Agent", "Mozilla/5.0")
            .send({ type: "project_view", targetId: 2, path: "/project/2" });

        expect(res.status).toBe(201);
        expect(analyticsService.logEvent).toHaveBeenCalledOnce();
    });

    it("filters bot requests with 202", async () => {
        const res = await request(app)
            .post("/api/v1/analytics/track")
            .set("User-Agent", "Googlebot/2.1")
            .send({ type: "page_view", path: "/" });

        expect(res.status).toBe(202);
        expect(analyticsService.logEvent).not.toHaveBeenCalled();
    });
});
