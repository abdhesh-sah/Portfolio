import { describe, expect, it, vi } from "vitest";

const dependencies = vi.hoisted(() => ({
    emailQueue: { add: vi.fn().mockResolvedValue(undefined) },
    redis: { set: vi.fn().mockResolvedValue("OK") },
}));

vi.mock("../lib/queue.js", () => ({ emailQueue: dependencies.emailQueue }));
vi.mock("../lib/redis.js", () => ({ redis: dependencies.redis }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));

import { NotificationService } from "./notification.service.js";
import type { Message } from "@portfolio/shared";

const message: Message = {
    id: 1,
    name: "Visitor",
    email: "visitor@example.com",
    subject: "Hello",
    message: "A message",
    createdAt: new Date(),
};

describe("contact auto-reply rate limit", () => {
    it("sends an auto-reply at most once per recipient per day", async () => {
        dependencies.redis.set.mockResolvedValueOnce("OK").mockResolvedValueOnce(null);
        const service = new NotificationService();

        service.sendContactNotification(message);
        await vi.waitFor(() => expect(dependencies.emailQueue.add).toHaveBeenCalledTimes(2));

        dependencies.emailQueue.add.mockClear();
        service.sendContactNotification(message);
        await vi.waitFor(() => expect(dependencies.emailQueue.add).toHaveBeenCalledTimes(1));

        expect(dependencies.emailQueue.add).toHaveBeenLastCalledWith("send-contact-email", expect.any(Object));
    });
});
