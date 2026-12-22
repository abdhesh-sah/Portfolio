import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import { getHttpErrorStatus } from "../lib/error-classification.js";

const repo = vi.hoisted(() => ({
    findByEmail: vi.fn(),
    create: vi.fn(),
    updateStatus: vi.fn(),
    unsubscribeById: vi.fn(),
    deleteById: vi.fn(),
    list: vi.fn(),
}));
const audit = vi.hoisted(() => vi.fn());

vi.mock("../repositories/subscriber.repository.js", () => ({
    SubscriberRepository: vi.fn().mockImplementation(function () {
        return repo;
    }),
}));
vi.mock("../lib/audit.js", () => ({ recordAudit: audit }));
vi.mock("../auth.js", () => ({
    isAuthenticated: (req: express.Request, res: express.Response, next: express.NextFunction) =>
        req.headers.authorization ? next() : void res.status(401).json({ message: "Unauthorized" }),
    isAdmin: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));

import subscribersRouter from "./subscribers.js";
import { buildUnsubscribeUrl } from "../lib/unsubscribe-token.js";

const app = express();
app.use(express.json());
app.use("/api/v1", subscribersRouter);
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    void _next;
    res.status(getHttpErrorStatus(error)).json({ message: "Request failed" });
});

const signedLink = (email: string) => new URL(buildUnsubscribeUrl("http://x", email));

describe("subscribers routes", () => {
    beforeEach(() => vi.clearAllMocks());

    it("only lets a logged-in admin list subscribers", async () => {
        expect((await request(app).get("/api/v1/subscribers")).status).toBe(401);
        expect((await request(app).get("/api/v1/")).status).toBe(404);
        repo.list.mockResolvedValue([]);
        expect((await request(app).get("/api/v1/subscribers").set("Authorization", "x")).status).toBe(200);
    });

    it("only lets a logged-in admin delete or unsubscribe by id", async () => {
        expect((await request(app).delete("/api/v1/subscribers/1")).status).toBe(401);
        expect((await request(app).post("/api/v1/subscribers/1/unsubscribe")).status).toBe(401);
        repo.deleteById.mockResolvedValue(false);
        expect((await request(app).delete("/api/v1/subscribers/1").set("Authorization", "x")).status).toBe(404);
    });

    it("answers a duplicate subscribe exactly like a new one", async () => {
        repo.findByEmail.mockResolvedValue({ id: 1, email: "a@example.com", status: "active" });
        const res = await request(app).post("/api/v1/subscribe").send({ email: "a@example.com" });
        expect(res.status).toBe(201);
        expect(res.body).toEqual({ success: true, message: "Subscribed successfully" });
        expect(audit).not.toHaveBeenCalled();
    });

    it("returns 400 for malformed subscribe requests", async () => {
        const response = await request(app).post("/api/v1/subscribe").send({});
        expect(response.status).toBe(400);
        expect(repo.findByEmail).not.toHaveBeenCalled();
    });

    it("refuses to unsubscribe without a valid token", async () => {
        const noToken = await request(app).post("/api/v1/unsubscribe").send({ email: "a@example.com" });
        expect(noToken.status).toBe(400);
        const badToken = await request(app).post("/api/v1/unsubscribe").send({ email: "a@example.com", token: "bad" });
        expect(badToken.status).toBe(403);
        expect(repo.findByEmail).not.toHaveBeenCalled();
    });

    it("unsubscribes with a valid signed link, and the link page is only a confirm button", async () => {
        const link = signedLink("a@example.com");
        const email = link.searchParams.get("email")!;
        const token = link.searchParams.get("token")!;

        const page = await request(app).get(`/api/v1/unsubscribe?email=${encodeURIComponent(email)}&token=${token}`);
        expect(page.status).toBe(200);
        expect(page.text).toContain("<form");
        expect(repo.findByEmail).not.toHaveBeenCalled();

        repo.findByEmail.mockResolvedValue({ id: 1, email, status: "active" });
        const res = await request(app).post("/api/v1/unsubscribe").send({ email, token });
        expect(res.status).toBe(200);
        expect(repo.updateStatus).toHaveBeenCalledWith(email, "unsubscribed");
    });
});
