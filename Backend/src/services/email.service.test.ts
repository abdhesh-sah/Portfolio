import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/queue.js", () => ({ emailQueue: null }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));

import { emailService } from "./email.service.js";

describe("email service", () => {
    it("rejects broadcasts when the email queue is unavailable", async () => {
        await expect(emailService.sendBroadcast({
            to: "subscriber@example.com",
            subject: "Update",
            html: "<p>Update</p>",
        })).rejects.toThrow("Email queue is unavailable");
    });
});
