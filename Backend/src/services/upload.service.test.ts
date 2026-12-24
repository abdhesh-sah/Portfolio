import { beforeEach, describe, expect, it, vi } from "vitest";

const fileTypeFromBufferMock = vi.hoisted(() => vi.fn());
const uploadStreamMock = vi.hoisted(() => vi.fn());
const recordAuditMock = vi.hoisted(() => vi.fn());

vi.mock("file-type", () => ({
    fileTypeFromBuffer: fileTypeFromBufferMock,
}));
vi.mock("../lib/cloudinary.js", () => ({
    cloudinary: {
        uploader: { upload_stream: uploadStreamMock },
    },
}));
vi.mock("../lib/audit.js", () => ({ recordAudit: recordAuditMock }));
vi.mock("../lib/logger.js", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { UploadService } from "./upload.service.js";

describe("UploadService", () => {
    beforeEach(() => vi.clearAllMocks());

    it("rejects uploadImage when magic bytes do not match an allowed image MIME type", async () => {
        fileTypeFromBufferMock.mockResolvedValueOnce({ mime: "application/pdf" });
        await expect(UploadService.uploadImage(Buffer.from("pdf"), "bad.png")).rejects.toThrow("Expected image");
        expect(uploadStreamMock).not.toHaveBeenCalled();
    });

    it("uploads valid images to Cloudinary and records audit", async () => {
        fileTypeFromBufferMock.mockResolvedValueOnce({ mime: "image/png" });
        uploadStreamMock.mockImplementationOnce((_opts: unknown, cb: (err: unknown, res: unknown) => void) => ({
            end: () => cb(null, { secure_url: "https://res.cloudinary.com/demo/image/upload/x.png", public_id: "x", format: "png" }),
        }));

        const res = await UploadService.uploadImage(Buffer.from("png"), "photo.png");
        expect(res).toEqual({
            url: "https://res.cloudinary.com/demo/image/upload/x.png",
            publicId: "x",
            format: "png",
            originalName: "photo.png",
        });
        expect(recordAuditMock).toHaveBeenCalledOnce();
    });

    it("rejects uploadImage when Cloudinary returns an error", async () => {
        fileTypeFromBufferMock.mockResolvedValueOnce({ mime: "image/jpeg" });
        uploadStreamMock.mockImplementationOnce((_opts: unknown, cb: (err: unknown, res: unknown) => void) => ({
            end: () => cb(new Error("Upload failed"), null),
        }));

        await expect(UploadService.uploadImage(Buffer.from("jpg"), "photo.jpg")).rejects.toThrow("Upload failed");
    });

    it("rejects code/text attachments containing null bytes", async () => {
        fileTypeFromBufferMock.mockResolvedValueOnce(undefined);
        await expect(
            UploadService.uploadAttachment(Buffer.from([0x61, 0x00, 0x62]), "evil.ts"),
        ).rejects.toThrow("Binary data detected");
    });

    it("rejects binary attachments whose magic bytes do not match extension", async () => {
        fileTypeFromBufferMock.mockResolvedValueOnce({ mime: "image/png" });
        await expect(
            UploadService.uploadAttachment(Buffer.from("png"), "fake.pdf"),
        ).rejects.toThrow("Invalid file content for .pdf extension");
    });

    it("rejects unsupported attachment extensions", async () => {
        fileTypeFromBufferMock.mockResolvedValueOnce(undefined);
        await expect(
            UploadService.uploadAttachment(Buffer.from("exe"), "malware.exe"),
        ).rejects.toThrow("is not supported");
    });

    it("uploads valid text/code attachments", async () => {
        fileTypeFromBufferMock.mockResolvedValueOnce(undefined);
        uploadStreamMock.mockImplementationOnce((_opts: unknown, cb: (err: unknown, res: unknown) => void) => ({
            end: () => cb(null, { secure_url: "https://res.cloudinary.com/demo/raw/upload/a.md", public_id: "a", format: "md" }),
        }));

        const res = await UploadService.uploadAttachment(Buffer.from("# Hello"), "readme.md");
        expect(res.originalName).toBe("readme.md");
    });
});
