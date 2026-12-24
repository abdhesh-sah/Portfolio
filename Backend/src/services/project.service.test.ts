import { beforeEach, describe, expect, it, vi } from "vitest";

const repository = vi.hoisted(() => ({
    findAll: vi.fn(),
    findAllAdmin: vi.fn(),
    findById: vi.fn(),
    findBySlug: vi.fn(),
    findPublicBySlug: vi.fn(),
    findByIds: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    bulkDelete: vi.fn(),
    bulkUpdateStatus: vi.fn(),
    reorder: vi.fn(),
    incrementViewCount: vi.fn(),
}));
const cache = vi.hoisted(() => ({
    key: vi.fn((...parts: unknown[]) => parts.join(":")),
    getOrSet: vi.fn(async (_key: string, _ttl: number, fallback: () => Promise<unknown>) => fallback()),
    track: vi.fn().mockResolvedValue(undefined),
    invalidate: vi.fn().mockResolvedValue(undefined),
    invalidateTracked: vi.fn().mockResolvedValue(undefined),
}));
const aiClient = vi.hoisted(() => ({
    generateContent: vi.fn(),
}));

vi.mock("../repositories/project.repository.js", () => ({ projectRepository: repository }));
vi.mock("../lib/cache.js", () => ({ CacheService: cache }));
vi.mock("../routes/chat.js", () => ({ CHAT_CACHE_KEY: "chat:cache" }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn() } }));
vi.mock("../lib/ai.js", () => ({ aiClient }));

import { ProjectService } from "./project.service.js";

describe("ProjectService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        cache.getOrSet.mockImplementation(async (_k: string, _ttl: number, fn: () => Promise<unknown>) => fn());
        cache.track.mockResolvedValue(undefined);
        cache.invalidate.mockResolvedValue(undefined);
        cache.invalidateTracked.mockResolvedValue(undefined);
        repository.findByIds.mockResolvedValue([{ id: 4, slug: "old-project" }]);
        repository.bulkDelete.mockResolvedValue(undefined);
        repository.bulkUpdateStatus.mockResolvedValue(undefined);
        repository.reorder.mockResolvedValue(undefined);
    });

    it.each([
        ["bulk delete", (service: ProjectService) => service.bulkDelete([4])],
        ["bulk status update", (service: ProjectService) => service.bulkUpdateStatus([4], "Archived")],
        ["reorder", (service: ProjectService) => service.updateReorder([4])],
    ])("%s invalidates each project's ID and slug caches", async (_operation, mutate) => {
        const service = new ProjectService();

        await mutate(service);

        expect(cache.invalidate).toHaveBeenCalledWith("project:item:4");
        expect(cache.invalidate).toHaveBeenCalledWith("project:item:old-project");
        expect(cache.invalidate).toHaveBeenCalledWith("project:item:public:old-project");
    });

    it("fetches public/admin lists and single items, tolerating cache track failures", async () => {
        const service = new ProjectService();
        repository.findAll.mockResolvedValue([{ id: 1 }]);
        repository.findAllAdmin.mockResolvedValue([{ id: 1 }, { id: 2 }]);
        repository.findById.mockResolvedValue({ id: 1 });
        repository.findBySlug.mockResolvedValue({ id: 1, slug: "p" });
        repository.findPublicBySlug.mockResolvedValue({ id: 1, slug: "p" });
        cache.track.mockRejectedValue(new Error("Redis error"));

        expect(await service.getAll("views", 10, 5)).toEqual([{ id: 1 }]);
        expect(await service.getAllAdmin()).toEqual([{ id: 1 }, { id: 2 }]);
        expect(await service.getById(1)).toEqual({ id: 1 });
        expect(await service.getBySlug("p")).toEqual({ id: 1, slug: "p" });
        expect(await service.getPublicBySlug("p")).toEqual({ id: 1, slug: "p" });
    });

    it("creates, updates, deletes, and swallows cache invalidation errors", async () => {
        const service = new ProjectService();
        cache.invalidateTracked.mockRejectedValue(new Error("Redis down"));
        repository.create.mockResolvedValue({ id: 1, slug: "p" });
        repository.findById.mockResolvedValue({ id: 1, slug: "old" });
        repository.update.mockResolvedValue({ id: 1, slug: "new" });

        expect(await service.create({ title: "P", slug: "p", description: "D", imageUrl: "https://x.com/a.png", category: "Web", techStack: [], status: "Completed" })).toEqual({ id: 1, slug: "p" });
        expect(await service.update(1, { slug: "new" })).toEqual({ id: 1, slug: "new" });
        await service.delete(1);
        expect(repository.delete).toHaveBeenCalledWith(1);
    });

    it("increments view count and generates AI summary (or throws if missing)", async () => {
        const service = new ProjectService();
        await service.incrementViewCount(1);
        expect(repository.incrementViewCount).toHaveBeenCalledWith(1);

        repository.findById.mockResolvedValueOnce(null);
        await expect(service.generateSummary(999)).rejects.toThrow("Project not found");

        repository.findById.mockResolvedValue({
            id: 1,
            title: "Portfolio",
            description: "Desc",
            techStack: ["TS"],
            problemStatement: "Prob",
            impact: "High",
            slug: "portfolio",
        });
        repository.update.mockResolvedValue({ id: 1, summary: "Two sentences." });
        aiClient.generateContent.mockResolvedValue("Two sentences.");

        expect(await service.generateSummary(1)).toBe("Two sentences.");
        expect(repository.update).toHaveBeenCalledWith(1, { summary: "Two sentences." });
    });
});
