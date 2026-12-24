import { beforeEach, describe, expect, it, vi } from "vitest";

const scopeRepository = vi.hoisted(() => ({
    create: vi.fn(),
    findById: vi.fn(),
    update: vi.fn(),
    findRecent: vi.fn(),
}));
const queueHolder = vi.hoisted(() => ({
    scopeQueue: { add: vi.fn() } as { add: ReturnType<typeof vi.fn> } | null,
}));

vi.mock("../repositories/scope.repository.js", () => ({ scopeRepository }));
vi.mock("../lib/queue.js", () => ({
    get scopeQueue() {
        return queueHolder.scopeQueue;
    },
}));
vi.mock("../lib/logger.js", () => ({ logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }));

import { ScopeService } from "./scope.service.js";

describe("ScopeService", () => {
    const service = new ScopeService();

    beforeEach(() => {
        vi.clearAllMocks();
        queueHolder.scopeQueue = { add: vi.fn().mockResolvedValue(undefined) };
    });

    it("persists a scope request and enqueues estimation job", async () => {
        scopeRepository.create.mockResolvedValue({ id: 10, status: "pending" });
        const result = await service.submitRequest({
            name: "Ada",
            email: "ada@example.com",
            projectType: "Web",
            description: "Build an app",
            features: ["Auth"],
        });

        expect(result.id).toBe(10);
        expect(queueHolder.scopeQueue?.add).toHaveBeenCalledWith("estimate", { requestId: 10 });
    });

    it("still returns the persisted request when queue is unavailable or throws", async () => {
        scopeRepository.create.mockResolvedValue({ id: 11, status: "pending" });
        queueHolder.scopeQueue = null;
        const noQueueRes = await service.submitRequest({
            name: "Ada",
            email: "ada@example.com",
            projectType: "Web",
            description: "Build",
            features: [],
        });
        expect(noQueueRes.id).toBe(11);

        queueHolder.scopeQueue = { add: vi.fn().mockRejectedValue(new Error("Redis down")) };
        const errRes = await service.submitRequest({
            name: "Ada",
            email: "ada@example.com",
            projectType: "Web",
            description: "Build",
            features: [],
        });
        expect(errRes.id).toBe(11);
    });

    it("delegates getById, updateRequest, and listRecent", async () => {
        scopeRepository.findById.mockResolvedValue({ id: 1 });
        scopeRepository.update.mockResolvedValue({ id: 1, status: "completed" });
        scopeRepository.findRecent.mockResolvedValue([]);

        expect(await service.getById(1)).toEqual({ id: 1 });
        expect(await service.updateRequest(1, { status: "completed" })).toEqual({ id: 1, status: "completed" });
        expect(await service.listRecent(5)).toEqual([]);
        expect(scopeRepository.findRecent).toHaveBeenCalledWith(5);
    });
});
