import { describe, expect, it, vi } from "vitest";
import { escapeHtml } from "./escape.js";
import { escapeXml } from "./xml-utils.js";

const recordMock = vi.hoisted(() => vi.fn());
vi.mock("../services/audit-log.service.js", () => ({
    auditLogService: { record: recordMock },
}));

import { recordAudit } from "./audit.js";

describe("escape utilities and audit helper", () => {
    it("escapes HTML special characters", () => {
        expect(escapeHtml("")).toBe("");
        expect(escapeHtml(`<script>"a" & 'b'</script>`)).toBe(
            "&lt;script&gt;&quot;a&quot; &amp; &#039;b&#039;&lt;/script&gt;",
        );
    });

    it("escapes XML special characters", () => {
        expect(escapeXml(null as unknown as string)).toBe("");
        expect(escapeXml(`<tag attr="1" alt='2'>&</tag>`)).toBe(
            "&lt;tag attr=&quot;1&quot; alt=&apos;2&apos;&gt;&amp;&lt;/tag&gt;",
        );
    });

    it("swallows audit persistence errors so recordAudit never throws", async () => {
        recordMock.mockRejectedValueOnce(new Error("DB offline"));
        expect(() => recordAudit("CREATE", "project", 1, null, { a: 1 })).not.toThrow();
        await Promise.resolve();
    });
});
