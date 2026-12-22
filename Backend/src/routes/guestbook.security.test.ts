import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

const guestbookService = vi.hoisted(() => ({
    getMessages: vi.fn(),
    addMessage: vi.fn(),
    approveMessage: vi.fn(),
    addReaction: vi.fn(),
    deleteMessage: vi.fn(),
}));

vi.mock("../services/guestbook.service.js", () => ({ guestbookService }));
vi.mock("../lib/rate-limit.js", () => ({
    guestbookLimiter: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));
vi.mock("../middleware/cache.js", () => ({
    cachePublic: () => (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));

import guestbookRoutes from "./guestbook.js";

const app = express();
app.use(express.json());
app.use("/api/v1/guestbook", guestbookRoutes);

const privateEntry = {
    id: 1,
    name: "Visitor",
    content: "A public message",
    email: "private@example.com",
    isApproved: true,
    reactions: {},
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
};

describe("public guestbook responses", () => {
    beforeEach(() => vi.clearAllMocks());

    it("redacts stored email addresses from the public list", async () => {
        guestbookService.getMessages.mockResolvedValue([privateEntry]);

        const response = await request(app).get("/api/v1/guestbook");

        expect(response.status).toBe(200);
        expect(response.body[0].email).toBeNull();
    });

    it("redacts stored email addresses from reaction responses", async () => {
        guestbookService.addReaction.mockResolvedValue(privateEntry);

        const response = await request(app)
            .post("/api/v1/guestbook/1/react")
            .send({ emoji: "🔥" });

        expect(response.status).toBe(200);
        expect(response.body.data.email).toBeNull();
    });

    it("does not return an email address in the public submission response", async () => {
        guestbookService.addMessage.mockResolvedValue(privateEntry);

        const response = await request(app)
            .post("/api/v1/guestbook")
            .send({ name: "Visitor", content: "A public message", email: "private@example.com" });

        expect(response.status).toBe(201);
        expect(response.body.data.email).toBeNull();
    });
});
