import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { db } from "../db.js";
import { CaseStudyRepository } from "./case-study.repository.js";

describe("CaseStudyRepository.findBySlug", () => {
    it("filters slug lookups to published case studies", async () => {
        await new CaseStudyRepository().findBySlug("draft-case-study");

        const queryBuilder = vi.mocked(db.select).mock.results[0]?.value;
        expect(queryBuilder).toBeDefined();
        const whereCondition = vi.mocked(queryBuilder!.where).mock.calls[0]?.[0];
        expect(whereCondition).toBeDefined();

        const query = new PgDialect().sqlToQuery(whereCondition!);
        expect(query.sql).toContain('"case_studies"."status"');
        expect(query.params).toEqual(["draft-case-study", "published"]);
    });
});
