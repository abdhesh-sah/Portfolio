import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";

const scopeService = vi.hoisted(() => ({
    submitRequest: vi.fn(),
}));

vi.mock("../services/scope.service.js", () => ({ scopeService }));
vi.mock("../auth.js", () => ({
    isAuthenticated: (req: express.Request, res: express.Response, next: express.NextFunction) =>
        req.headers.authorization ? next() : void res.status(401).json({ message: "Unauthorized" }),
}));

import scopeRouter from "./scope.js";

const app = express();
app.use(express.json());
app.use("/api/v1/scope", scopeRouter);

describe("scope request route", () => {
    beforeEach(() => vi.clearAllMocks());

    it("requires authentication before accepting a request", async () => {
        const response = await request(app)
            .post("/api/v1/scope/request")
            .send({ name: "Visitor", email: "target@example.com", description: "A request description" });

        expect(response.status).toBe(401);
        expect(scopeService.submitRequest).not.toHaveBeenCalled();
    });

    it("still accepts valid requests from authenticated callers", async () => {
        scopeService.submitRequest.mockResolvedValue({ id: 42, status: "queued" });

        const response = await request(app)
            .post("/api/v1/scope/request")
            .set("Authorization", "Bearer test")
            .send({ name: "Visitor", email: "target@example.com", description: "A request description" });

        expect(response.status).toBe(202);
        expect(scopeService.submitRequest).toHaveBeenCalledWith({
            name: "Visitor",
            email: "target@example.com",
            description: "A request description",
            features: [],
        });
    });
});
