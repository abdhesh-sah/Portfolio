import { beforeEach, describe, expect, it, vi } from "vitest";

const lookupMock = vi.hoisted(() => vi.fn());

vi.mock("dns/promises", () => ({
    default: { lookup: lookupMock },
}));

import { isPrivateIP, validateSafeUrl } from "./url-validator.js";

describe("isPrivateIP", () => {
    it.each([
        "10.0.0.1",
        "172.16.0.1",
        "172.31.255.255",
        "192.168.1.1",
        "127.0.0.1",
        "0.0.0.0",
        "169.254.169.254",
        "224.0.0.1",
        "not-an-ip",
        "256.0.0.1",
        "::1",
    ])("treats %s as private or invalid", (ip) => {
        expect(isPrivateIP(ip)).toBe(true);
    });

    it.each(["8.8.8.8", "1.1.1.1", "172.32.0.1", "192.167.1.1"])("allows public IP %s", (ip) => {
        expect(isPrivateIP(ip)).toBe(false);
    });
});

describe("validateSafeUrl", () => {
    beforeEach(() => vi.clearAllMocks());

    it("rejects non-HTTP(S) protocols", async () => {
        await expect(validateSafeUrl("file:///etc/passwd")).rejects.toThrow("Invalid protocol");
    });

    it("rejects raw private IP URLs", async () => {
        await expect(validateSafeUrl("http://127.0.0.1:8080/health")).rejects.toThrow("private IP");
    });

    it("allows raw public IP URLs", async () => {
        const result = await validateSafeUrl("https://1.1.1.1/health");
        expect(result).toEqual({ url: "https://1.1.1.1/health", resolvedIp: "1.1.1.1" });
    });

    it("rejects hostnames that resolve to private IPs", async () => {
        lookupMock.mockResolvedValueOnce({ address: "10.0.0.5", family: 4 });
        await expect(validateSafeUrl("https://internal.example")).rejects.toThrow("private IP");
    });

    it("rejects when DNS lookup fails", async () => {
        lookupMock.mockRejectedValueOnce(new Error("ENOTFOUND"));
        await expect(validateSafeUrl("https://missing.example")).rejects.toThrow("DNS lookup failed");
    });

    it("returns resolved IP for public hostnames", async () => {
        lookupMock.mockResolvedValueOnce({ address: "93.184.216.34", family: 4 });
        const result = await validateSafeUrl("https://example.com/health");
        expect(result).toEqual({ url: "https://example.com/health", resolvedIp: "93.184.216.34" });
    });
});
