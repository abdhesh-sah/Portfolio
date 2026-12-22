import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const services = vi.hoisted(() => ({
    projectService: { getAll: vi.fn() },
    articleService: { getAll: vi.fn() },
}));

vi.mock("../services/project.service.js", () => ({ projectService: services.projectService }));
vi.mock("../services/article.service.js", () => ({ articleService: services.articleService }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn() } }));

import { sitemapRoutes } from "./sitemap.js";

const app = express();
app.use("/", sitemapRoutes);

describe("sitemap routes", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv("PUBLIC_URL", "https://portfolio.example");
        services.projectService.getAll.mockResolvedValue([{ id: 7, slug: "visible-project" }]);
        services.articleService.getAll.mockResolvedValue([
            { slug: "published-post", status: "published" },
        ]);
    });

    it("lists only published articles and links to real frontend routes", async () => {
        const response = await request(app).get("/");

        expect(response.status).toBe(200);
        expect(services.articleService.getAll).toHaveBeenCalledWith("published");
        expect(response.text).toContain("https://portfolio.example/project/7");
        expect(response.text).toContain("https://portfolio.example/blog/published-post");
        expect(response.text).not.toContain("/projects/visible-project");
        expect(response.text).not.toContain("/articles/");
    });
});
