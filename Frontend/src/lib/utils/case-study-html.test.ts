import { describe, it, expect } from "vitest";
import { renderCaseStudyHtml } from "./case-study-html";

describe("renderCaseStudyHtml", () => {
    it("keeps line breaks and basic formatting", () => {
        expect(renderCaseStudyHtml("one\ntwo <strong>three</strong>")).toBe("one<br>two <strong>three</strong>");
    });

    it("removes scripts, event handlers and javascript links", () => {
        const html = renderCaseStudyHtml('<img src=x onerror=alert(1)><script>alert(2)</script><a href="javascript:alert(3)">hi</a>');
        expect(html).not.toMatch(/onerror|<script|javascript:|<img/i);
    });
});
