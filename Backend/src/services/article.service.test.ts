import { beforeEach, describe, expect, it, vi } from "vitest";

const articleRepository = vi.hoisted(() => ({
    findAll: vi.fn(),
    findBySlug: vi.fn(),
    findPublishedBySlug: vi.fn(),
    findById: vi.fn(),
    findByIds: vi.fn(),
    findRelated: vi.fn(),
    search: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    bulkDelete: vi.fn(),
    incrementViewCount: vi.fn(),
    addReaction: vi.fn(),
}));

const cache = vi.hoisted(() => ({
    key: vi.fn((...parts: unknown[]) => parts.filter((p) => p !== undefined).join(":")),
    getOrSet: vi.fn(async (_key: string, _ttl: number, fn: () => Promise<unknown>) => fn()),
    track: vi.fn().mockResolvedValue(undefined),
    invalidate: vi.fn().mockResolvedValue(undefined),
    invalidateTracked: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../repositories/article.repository.js", () => ({ articleRepository }));
vi.mock("../lib/cache.js", () => ({ CacheService: cache }));
vi.mock("../routes/chat.js", () => ({ CHAT_CACHE_KEY: "chat:system-prompt" }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));

import { ArticleService } from "./article.service.js";

describe("ArticleService", () => {
    const service = new ArticleService();

    beforeEach(() => vi.clearAllMocks());

    it("passes status, limit, and offset when fetching articles and swallows track errors", async () => {
        articleRepository.findAll.mockResolvedValue([]);
        cache.track.mockRejectedValueOnce(new Error("Redis error"));

        expect(await service.getAll("published", 25, 50)).toEqual([]);
        expect(articleRepository.findAll).toHaveBeenCalledWith("published", 25, 50);
        expect(cache.key).toHaveBeenCalledWith("article", "list", "published:25:50");
    });

    it("fetches by slug, published slug, and id, tolerating cache track errors", async () => {
        articleRepository.findBySlug.mockResolvedValue({ id: 1, slug: "a" });
        articleRepository.findPublishedBySlug.mockResolvedValue({ id: 1, slug: "a" });
        articleRepository.findById.mockResolvedValue({ id: 1, slug: "a" });
        cache.track.mockRejectedValue(new Error("Redis down"));

        expect(await service.getBySlug("a")).toEqual({ id: 1, slug: "a" });
        expect(await service.getPublishedBySlug("a")).toEqual({ id: 1, slug: "a" });
        expect(await service.findById(1)).toEqual({ id: 1, slug: "a" });
    });

    it("returns empty array for blank search queries and trims non-empty queries", async () => {
        expect(await service.search("   ")).toEqual([]);
        expect(articleRepository.search).not.toHaveBeenCalled();

        articleRepository.search.mockResolvedValue([{ id: 1, title: "Intro" }]);
        expect(await service.search("  intro  ")).toEqual([{ id: 1, title: "Intro" }]);
        expect(articleRepository.search).toHaveBeenCalledWith("intro", 10);
    });

    it("auto-generates slug and readTimeMinutes on create", async () => {
        articleRepository.create.mockImplementation(async (data: unknown) => ({ id: 1, ...(data as object) }));
        const words = Array(401).fill("word").join(" ");
        const created = await service.create({
            title: "Hello World!",
            content: `<p>${words}</p>`,
            status: "draft",
            readTimeMinutes: 0,
        });
        expect(created.slug).toBe("hello-world");
        expect(created.readTimeMinutes).toBe(3);
    });

    it("throws on update when article does not exist and invalidates old/new slugs on change", async () => {
        articleRepository.findById.mockResolvedValueOnce(null);
        await expect(service.update(99, { title: "X" })).rejects.toThrow("Article with id 99 not found");

        articleRepository.findById.mockResolvedValueOnce({ id: 1, slug: "old-slug" });
        articleRepository.update.mockResolvedValueOnce({ id: 1, slug: "new-slug" });
        cache.invalidate.mockRejectedValueOnce(new Error("cache error"));

        const updated = await service.update(1, { content: "one two", slug: "new-slug" });
        expect(updated.slug).toBe("new-slug");
        expect(articleRepository.update).toHaveBeenCalledWith(
            1,
            expect.objectContaining({ readTimeMinutes: 1, slug: "new-slug" }),
        );
    });

    it("handles delete, bulkDelete, related articles, view counts, and reactions", async () => {
        articleRepository.findById.mockResolvedValueOnce({ id: 1, slug: "a" });
        await service.delete(1);
        expect(articleRepository.delete).toHaveBeenCalledWith(1);

        articleRepository.findByIds.mockResolvedValueOnce([{ id: 1, slug: "a" }, null]);
        await service.bulkDelete([1, 2]);
        expect(articleRepository.bulkDelete).toHaveBeenCalledWith([1, 2]);

        articleRepository.findRelated.mockResolvedValueOnce([]);
        expect(await service.getRelatedArticles(1, 2)).toEqual([]);

        await service.incrementViewCount(1);
        expect(articleRepository.incrementViewCount).toHaveBeenCalledWith(1);

        articleRepository.addReaction.mockResolvedValueOnce({ id: 1, slug: "a" });
        expect(await service.addReaction(1, "🔥")).toEqual({ id: 1, slug: "a" });
    });
});
