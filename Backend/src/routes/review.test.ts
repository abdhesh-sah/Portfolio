import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

const aiReviewService = vi.hoisted(() => ({
    getLatestReview: vi.fn(),
    triggerReview: vi.fn(),
}));
const projectService = vi.hoisted(() => ({
    getById: vi.fn(),
}));

vi.mock("../services/ai-review.service.js", () => ({ aiReviewService }));
vi.mock("../services/project.service.js", () => ({ projectService }));
vi.mock("../auth.js", () => ({
    isAuthenticated: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));
vi.mock("../lib/audit.js", () => ({ recordAudit: vi.fn() }));
vi.mock("../lib/rate-limit.js", () => ({
    aiLimiter: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));

import { registerReviewRoutes } from "./review.js";

const app = express();
app.use(express.json());
const router = express.Router();
registerReviewRoutes(router);
app.use("/api/v1", router);

describe("review routes", () => {
    beforeEach(() => vi.clearAllMocks());

    it("returns 404 when requesting review of a hidden project", async () => {
        projectService.getById.mockResolvedValue({ id: 5, isHidden: true });
        const res = await request(app).get("/api/v1/projects/5/review");
        expect(res.status).toBe(404);
        expect(aiReviewService.getLatestReview).not.toHaveBeenCalled();
    });

    it("returns 404 when no review exists for a visible project", async () => {
        projectService.getById.mockResolvedValue({ id: 5, isHidden: false });
        aiReviewService.getLatestReview.mockResolvedValue(null);
        const res = await request(app).get("/api/v1/projects/5/review");
        expect(res.status).toBe(404);
    });

    it("returns the latest review for a visible project", async () => {
        projectService.getById.mockResolvedValue({ id: 5, isHidden: false });
        aiReviewService.getLatestReview.mockResolvedValue({ id: 10, projectId: 5, status: "completed" });
        const res = await request(app).get("/api/v1/projects/5/review");
        expect(res.status).toBe(200);
        expect(res.body.data.id).toBe(10);
    });

    it("triggers an AI review on POST /projects/:id/review", async () => {
        aiReviewService.triggerReview.mockResolvedValue({ id: 11, projectId: 5, status: "processing" });
        const res = await request(app).post("/api/v1/projects/5/review");
        expect(res.status).toBe(202);
        expect(res.body.data.id).toBe(11);
    });
});
