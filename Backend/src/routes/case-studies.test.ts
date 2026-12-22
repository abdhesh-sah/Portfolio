import { describe, expect, it } from "vitest";
import { updateCaseStudySchema } from "./case-studies.js";

describe("case study update validation", () => {
    it("allows only editable case study fields", () => {
        expect(updateCaseStudySchema.safeParse({
            title: "Updated title",
            content: "Updated content",
            status: "published",
        }).success).toBe(true);
    });

    it("rejects unknown fields and invalid status values", () => {
        expect(updateCaseStudySchema.safeParse({
            title: "Updated title",
            projectId: 123,
        }).success).toBe(false);
        expect(updateCaseStudySchema.safeParse({ status: "archived" }).success).toBe(false);
    });
});
