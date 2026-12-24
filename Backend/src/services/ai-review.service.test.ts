import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const codeReviewRepository = vi.hoisted(() => ({
    findByProjectId: vi.fn(),
    create: vi.fn(),
    updateStatus: vi.fn(),
}));
const projectService = vi.hoisted(() => ({
    getById: vi.fn(),
}));

vi.mock("../repositories/code-review.repository.js", () => ({ codeReviewRepository }));
vi.mock("./project.service.js", () => ({ projectService }));
vi.mock("../lib/logger.js", () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock("../env.js", () => ({
    env: { GEMINI_API_KEY: "test-key", GEMINI_MODEL: "gemini-2.0-flash" },
}));

import { AIReviewService } from "./ai-review.service.js";

describe("AIReviewService", () => {
    const service = new AIReviewService();

    beforeEach(() => vi.clearAllMocks());
    afterEach(() => vi.unstubAllGlobals());

    it("throws when triggering review for a nonexistent project", async () => {
        projectService.getById.mockResolvedValue(null);
        await expect(service.triggerReview(999)).rejects.toThrow("Project not found");
    });

    it("completes review with extracted badges when Gemini succeeds", async () => {
        projectService.getById.mockResolvedValue({
            id: 1,
            title: "<b>App</b>",
            description: "Desc",
            techStack: ["TS"],
            githubUrl: "https://github.com/acme/app",
        });
        codeReviewRepository.create.mockResolvedValue({ id: 5, projectId: 1, status: "processing" });
        codeReviewRepository.updateStatus.mockResolvedValue(undefined);

        const fetchMock = vi.fn(async (url: string) => {
            if (url.includes("/readme")) return new Response("# README", { status: 200 });
            if (url.includes("/contents")) return new Response(JSON.stringify([{ type: "file", path: "index.ts" }]), { status: 200 });
            return new Response(JSON.stringify({
                candidates: [{ content: { parts: [{ text: "Strong security, performance, architecture, and testing." }] } }],
            }), { status: 200 });
        });
        vi.stubGlobal("fetch", fetchMock);

        const review = await service.triggerReview(1);
        expect(review.id).toBe(5);

        await vi.waitFor(() =>
            expect(codeReviewRepository.updateStatus).toHaveBeenCalledWith(
                5,
                "completed",
                expect.stringContaining("Strong security"),
                ["security", "performance", "architecture", "testing"],
            ),
        );
    });

    it("marks review as failed when Gemini returns a non-OK response", async () => {
        projectService.getById.mockResolvedValue({
            id: 2,
            title: "App",
            description: "Desc",
            techStack: [],
            githubUrl: null,
        });
        codeReviewRepository.create.mockResolvedValue({ id: 6, projectId: 2, status: "processing" });
        codeReviewRepository.updateStatus.mockResolvedValue(undefined);

        vi.stubGlobal("fetch", vi.fn(async () => new Response("error", { status: 503 })));

        await service.triggerReview(2);
        await vi.waitFor(() =>
            expect(codeReviewRepository.updateStatus).toHaveBeenCalledWith(
                6,
                "failed",
                undefined,
                undefined,
                "Gemini API error: 503",
            ),
        );
    });

    it("delegates getLatestReview", async () => {
        codeReviewRepository.findByProjectId.mockResolvedValue({ id: 9 });
        expect(await service.getLatestReview(1)).toEqual({ id: 9 });
    });
});
