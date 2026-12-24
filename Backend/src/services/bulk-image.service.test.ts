import { beforeEach, describe, expect, it, vi } from "vitest";

const projectRepository = vi.hoisted(() => ({ findAllAdmin: vi.fn(), update: vi.fn() }));
const testimonialRepository = vi.hoisted(() => ({ findAll: vi.fn(), update: vi.fn() }));
const articleRepository = vi.hoisted(() => ({ findAll: vi.fn(), update: vi.fn() }));
const settingsRepository = vi.hoisted(() => ({ getSettings: vi.fn(), updateSettings: vi.fn() }));
const seoSettingsRepository = vi.hoisted(() => ({ getAll: vi.fn(), update: vi.fn() }));
const uploadImageMock = vi.hoisted(() => vi.fn());
const fetchSafeUrlMock = vi.hoisted(() => vi.fn());

vi.mock("../repositories/project.repository.js", () => ({ projectRepository }));
vi.mock("../repositories/testimonial.repository.js", () => ({ testimonialRepository }));
vi.mock("../repositories/article.repository.js", () => ({ articleRepository }));
vi.mock("../repositories/settings.repository.js", () => ({ settingsRepository }));
vi.mock("../repositories/seo-settings.repository.js", () => ({ seoSettingsRepository }));
vi.mock("./upload.service.js", () => ({ UploadService: { uploadImage: uploadImageMock } }));
vi.mock("../lib/safe-fetch.js", () => ({ fetchSafeUrl: fetchSafeUrlMock }));
vi.mock("../lib/logger.js", () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));

import { BulkImageService } from "./bulk-image.service.js";

describe("BulkImageService", () => {
    beforeEach(() => vi.clearAllMocks());

    it("optimizes Cloudinary URLs, migrates external images, and isolates failures", async () => {
        projectRepository.findAllAdmin.mockResolvedValue([
            { id: 1, imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/a.png" },
            { id: 2, imageUrl: "https://external.example/pic.png" },
            { id: 3, imageUrl: "https://bad.example/not-image" },
        ]);
        testimonialRepository.findAll.mockResolvedValue([]);
        articleRepository.findAll.mockResolvedValue([]);
        settingsRepository.getSettings.mockResolvedValue(null);
        seoSettingsRepository.getAll.mockResolvedValue([]);

        fetchSafeUrlMock.mockImplementation(async (url: string) => {
            if (url.includes("external.example")) {
                return new Response(Uint8Array.from([1, 2, 3]), {
                    status: 200,
                    headers: { "content-type": "image/png" },
                });
            }
            return new Response("html", { status: 200, headers: { "content-type": "text/html" } });
        });
        uploadImageMock.mockResolvedValue({
            url: "https://res.cloudinary.com/demo/image/upload/migrated.png",
        });

        const stats = await BulkImageService.optimizeAll();

        expect(stats.totalScanned).toBe(3);
        expect(stats.optimizedUrls).toBe(1);
        expect(stats.migratedToCloudinary).toBe(1);
        expect(stats.failed).toBe(1);
        expect(projectRepository.update).toHaveBeenCalledWith(1, {
            imageUrl: "https://res.cloudinary.com/demo/image/upload/q_auto,f_auto/v1/a.png",
        });
        expect(projectRepository.update).toHaveBeenCalledWith(2, {
            imageUrl: "https://res.cloudinary.com/demo/image/upload/q_auto,f_auto/migrated.png",
        });
    });
});
