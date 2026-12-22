import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { ZodError } from "zod";

const articleService = vi.hoisted(() => ({
    addReaction: vi.fn(),
}));

vi.mock("../services/article.service.js", () => ({ articleService }));

import { articlesRouter } from "./articles.js";

const app = express();
app.use(express.json());
app.use("/api/v1/articles", articlesRouter);
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    void _next;
    res.status(error instanceof ZodError ? 400 : 500).json({ message: "Request failed" });
});

describe("article reaction route", () => {
    beforeEach(() => vi.clearAllMocks());

    it("rejects reactions that are not offered by the UI", async () => {
        const response = await request(app)
            .post("/api/v1/articles/1/react")
            .send({ emoji: "😂" });

        expect(response.status).toBe(400);
        expect(articleService.addReaction).not.toHaveBeenCalled();
    });

    it("accepts an offered reaction", async () => {
        articleService.addReaction.mockResolvedValue({ reactions: { "🚀": 1 } });

        const response = await request(app)
            .post("/api/v1/articles/1/react")
            .send({ emoji: "🚀" });

        expect(response.status).toBe(200);
        expect(response.body.data).toEqual({ "🚀": 1 });
    });
});
