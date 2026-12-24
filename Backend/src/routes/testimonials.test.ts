import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { getHttpErrorStatus } from "../lib/error-classification.js";

const testimonialService = vi.hoisted(() => ({
    getAll: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
}));

vi.mock("../services/testimonial.service.js", () => ({ testimonialService }));
vi.mock("../services/email.service.js", () => ({ emailService: { sendTestimonialRequest: vi.fn() } }));
vi.mock("../auth.js", () => ({
    isAuthenticated: (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));
vi.mock("../middleware/cache.js", () => ({
    cachePublic: () => (_req: express.Request, _res: express.Response, next: express.NextFunction) => next(),
}));
vi.mock("../lib/audit.js", () => ({ recordAudit: vi.fn() }));

import { registerTestimonialRoutes } from "./testimonials.js";

const app = express();
app.use(express.json());
const router = express.Router();
registerTestimonialRoutes(router);
app.use("/api/v1", router);
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    void _next;
    res.status(getHttpErrorStatus(err)).json({ message: err instanceof Error ? err.message : "Error" });
});

describe("testimonial routes", () => {
    beforeEach(() => vi.clearAllMocks());

    it("passes only sent fields on PATCH /testimonials/:id without applying defaults", async () => {
        testimonialService.update.mockResolvedValue({ id: 1, name: "New" });
        const res = await request(app).patch("/api/v1/testimonials/1").send({ name: "New" });
        expect(res.status).toBe(200);
        expect(testimonialService.update).toHaveBeenCalledWith(1, { name: "New" });
    });

    it("returns 400 on empty {} testimonial update", async () => {
        const res = await request(app).patch("/api/v1/testimonials/1").send({});
        expect(res.status).toBe(400);
    });

    it("returns 404 when updating a nonexistent testimonial", async () => {
        const notFound = Object.assign(new Error("Testimonial with id 999 not found"), { status: 404 });
        testimonialService.update.mockRejectedValue(notFound);
        const res = await request(app).patch("/api/v1/testimonials/999").send({ name: "New" });
        expect(res.status).toBe(404);
    });
});
