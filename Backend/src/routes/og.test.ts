import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dependencies = vi.hoisted(() => ({
    generateOgImageBuffer: vi.fn(async () => Buffer.from("image")),
    sanitizeOgText: vi.fn((value: string) => value),
    projectService: { getPublicBySlug: vi.fn() },
    articleService: { getPublishedBySlug: vi.fn() },
}));

vi.mock("../lib/og.js", () => ({
    generateOgImageBuffer: dependencies.generateOgImageBuffer,
    sanitizeOgText: dependencies.sanitizeOgText,
}));
vi.mock("../services/project.service.js", () => ({ projectService: dependencies.projectService }));
vi.mock("../services/article.service.js", () => ({ articleService: dependencies.articleService }));
vi.mock("../lib/redis.js", () => ({ redis: null }));
vi.mock("../lib/logger.js", () => ({ logger: { warn: vi.fn() } }));

import ogRoutes from "./og.js";

const app = express();
app.use("/", ogRoutes);

describe("OG routes", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        dependencies.projectService.getPublicBySlug.mockResolvedValue(null);
        dependencies.articleService.getPublishedBySlug.mockResolvedValue(null);
    });

    it("does not render hidden projects or draft articles", async () => {
        expect((await request(app).get("/project/hidden")).status).toBe(404);
        expect((await request(app).get("/article/draft")).status).toBe(404);
        expect(dependencies.projectService.getPublicBySlug).toHaveBeenCalledWith("hidden");
        expect(dependencies.articleService.getPublishedBySlug).toHaveBeenCalledWith("draft");
        expect(dependencies.generateOgImageBuffer).not.toHaveBeenCalled();
    });

    it("rate-limits custom query-parameter image rendering", async () => {
        let lastStatus = 0;
        for (let requestNumber = 0; requestNumber < 31; requestNumber++) {
            const response = await request(app)
                .get("/?title=custom")
                .set("x-test-force-rate-limit", "true");
            lastStatus = response.status;
        }

        expect(lastStatus).toBe(429);
        expect(dependencies.generateOgImageBuffer).toHaveBeenCalledTimes(30);
    });
});
