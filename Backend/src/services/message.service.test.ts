import { beforeEach, describe, expect, it, vi } from "vitest";

const messageRepository = vi.hoisted(() => ({
    findAll: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    bulkDelete: vi.fn(),
}));

vi.mock("../repositories/message.repository.js", () => ({ messageRepository }));
vi.mock("../lib/logger.js", () => ({ logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }));

import { MessageService } from "./message.service.js";

describe("MessageService", () => {
    const service = new MessageService();

    beforeEach(() => vi.clearAllMocks());

    it("rejects submissions when the honeypot field is populated", async () => {
        await expect(
            service.create({
                name: "Bot",
                email: "bot@example.com",
                message: "Spam",
                _bnt_id: "trap",
            }),
        ).rejects.toThrow("Message rejected");
        expect(messageRepository.create).not.toHaveBeenCalled();
    });

    it("stores plain-text message fields without stripping characters", async () => {
        messageRepository.create.mockResolvedValue({ id: 1, name: "A < B", message: "1 < 2 & 3 > 0" });
        const result = await service.create({
            name: "A < B",
            email: "user@example.com",
            subject: "x < y",
            message: "1 < 2 & 3 > 0",
        });
        expect(messageRepository.create).toHaveBeenCalledWith(
            expect.objectContaining({ name: "A < B", subject: "x < y", message: "1 < 2 & 3 > 0" }),
        );
        expect(result.id).toBe(1);
    });

    it("delegates getAll, getById, delete, and bulkDelete", async () => {
        messageRepository.findAll.mockResolvedValue([]);
        messageRepository.findById.mockResolvedValue(null);
        messageRepository.delete.mockResolvedValue(true);
        messageRepository.bulkDelete.mockResolvedValue(undefined);

        expect(await service.getAll(20, 10)).toEqual([]);
        expect(messageRepository.findAll).toHaveBeenCalledWith(20, 10);
        expect(await service.getById(5)).toBeNull();
        expect(await service.delete(5)).toBe(true);
        await service.bulkDelete([1, 2]);
        expect(messageRepository.bulkDelete).toHaveBeenCalledWith([1, 2]);
    });
});
