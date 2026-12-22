import { beforeEach, describe, expect, it, vi } from "vitest";

const repository = vi.hoisted(() => ({
    findByIds: vi.fn(),
    bulkDelete: vi.fn(),
    bulkUpdateStatus: vi.fn(),
    reorder: vi.fn(),
}));
const cache = vi.hoisted(() => ({
    key: vi.fn((...parts: unknown[]) => parts.join(":")),
    getOrSet: vi.fn(),
    track: vi.fn(),
    invalidate: vi.fn().mockResolvedValue(undefined),
    invalidateTracked: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../repositories/project.repository.js", () => ({ projectRepository: repository }));
vi.mock("../lib/cache.js", () => ({ CacheService: cache }));
vi.mock("../routes/chat.js", () => ({ CHAT_CACHE_KEY: "chat:cache" }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn() } }));
vi.mock("../lib/ai.js", () => ({ aiClient: { generateContent: vi.fn() } }));

import { ProjectService } from "./project.service.js";

describe("project bulk cache invalidation", () => {
    beforeEach(() => {
        vi.clearAllMocks();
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
});
