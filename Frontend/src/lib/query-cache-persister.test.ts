import { describe, expect, it } from "vitest";
import { isCacheable } from "./query-cache-persister";

describe("query cache persistence", () => {
    it("allows only exact public cache keys", () => {
        expect(isCacheable(["projects"])).toBe(true);
        expect(isCacheable(["/api/v1/projects"])).toBe(true);
        expect(isCacheable(["/api/v1/admin-projects"])).toBe(false);
        expect(isCacheable(["admin-projects"])).toBe(false);
        expect(isCacheable(["/api/v1/articles"])).toBe(true);
        expect(isCacheable(["/api/v1/admin-articles"])).toBe(false);
    });
});
