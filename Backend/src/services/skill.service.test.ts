import { beforeEach, describe, expect, it, vi } from "vitest";

const skillRepository = vi.hoisted(() => ({
    findAll: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    bulkDelete: vi.fn(),
    endorse: vi.fn(),
}));

const cache = vi.hoisted(() => ({
    key: vi.fn((...parts: unknown[]) => parts.join(":")),
    getOrSet: vi.fn(async (_key: string, _ttl: number, fn: () => Promise<unknown>) => fn()),
    invalidate: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../repositories/skill.repository.js", () => ({ skillRepository }));
vi.mock("../lib/cache.js", () => ({ CacheService: cache }));
vi.mock("../routes/chat.js", () => ({ CHAT_CACHE_KEY: "chat:system-prompt" }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn() } }));

import { SkillService } from "./skill.service.js";

describe("SkillService", () => {
    const service = new SkillService();

    beforeEach(() => vi.clearAllMocks());

    it("retrieves all skills and single skill via cache", async () => {
        skillRepository.findAll.mockResolvedValue([{ id: 1, name: "TS" }]);
        skillRepository.findById.mockResolvedValue({ id: 1, name: "TS" });

        expect(await service.getAll()).toEqual([{ id: 1, name: "TS" }]);
        expect(await service.getById(1)).toEqual({ id: 1, name: "TS" });
    });

    it("invalidates list and item caches on create, update, delete, bulkDelete, and endorse", async () => {
        skillRepository.create.mockResolvedValue({ id: 2, name: "Rust" });
        skillRepository.update.mockResolvedValue({ id: 2, name: "Rust", mastery: 80 });
        skillRepository.endorse.mockResolvedValue({ id: 2, name: "Rust", endorsements: 1 });

        await service.create({ name: "Rust", category: "Lang", status: "Core", icon: "Code", description: "", proof: "", mastery: 50, x: 0, y: 0, endorsements: 0 });
        expect(cache.invalidate).toHaveBeenCalledWith("skill:list", "chat:system-prompt");

        await service.update(2, { mastery: 80 });
        expect(cache.invalidate).toHaveBeenCalledWith("skill:list", "chat:system-prompt", "skill:item:2");

        await service.endorse(2);
        expect(cache.invalidate).toHaveBeenCalledWith("skill:list", "chat:system-prompt", "skill:item:2");

        await service.delete(2);
        await service.bulkDelete([2, 3]);
        expect(cache.invalidate).toHaveBeenCalledWith("skill:item:2", "skill:item:3");
    });
});
