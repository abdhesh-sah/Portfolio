import { beforeEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({
    key: vi.fn((feature: string, namespace: string, identifier: string) => `${feature}:${namespace}:${identifier}`),
    getOrSet: vi.fn(async (_key: string, _ttl: number, fallback: () => Promise<unknown>) => fallback()),
    invalidate: vi.fn(async (..._keys: string[]) => {
        void _keys;
    }),
}));

vi.mock("../lib/cache.js", () => ({ CacheService: cache }));

import { guestbookTable } from "@portfolio/shared";
import { db } from "../db.js";
import { GuestbookService } from "./guestbook.service.js";

describe("GuestbookService public list", () => {
    const service = new GuestbookService();

    beforeEach(() => vi.clearAllMocks());

    it("selects only public fields and invalidates the legacy list cache", async () => {
        await service.getMessages();

        expect(db.select).toHaveBeenCalledWith({
            id: guestbookTable.id,
            name: guestbookTable.name,
            content: guestbookTable.content,
            isApproved: guestbookTable.isApproved,
            reactions: guestbookTable.reactions,
            createdAt: guestbookTable.createdAt,
        });
        expect(cache.invalidate).toHaveBeenCalledWith("guestbook:list:approved");
        expect(cache.getOrSet).toHaveBeenCalledWith(
            "guestbook:list:approved-public-v2",
            3600,
            expect.any(Function),
        );
    });
});
