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

describe("contact notification", () => {
    it("queues only the admin contact notification and does not send an auto-reply", async () => {
        const service = new NotificationService();

        service.sendContactNotification(message);
        await vi.waitFor(() => expect(dependencies.emailQueue.add).toHaveBeenCalledTimes(1));

        expect(dependencies.emailQueue.add).toHaveBeenCalledWith("send-contact-email", expect.any(Object));
    });
});
