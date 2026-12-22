import { describe, it, expect } from "vitest";
import { chatSchema } from "./chat.js";

const msg = (text: string) => ({ role: "user" as const, parts: [{ text }] });

describe("chatSchema limits", () => {
    it("accepts normal conversations", () => {
        expect(chatSchema.safeParse({ messages: [msg("hello")] }).success).toBe(true);
        expect(chatSchema.safeParse({ messages: [msg("a".repeat(4000))] }).success).toBe(true);
    });

    it("rejects oversized text, too many parts and too many messages", () => {
        expect(chatSchema.safeParse({ messages: [msg("a".repeat(4001))] }).success).toBe(false);
        expect(chatSchema.safeParse({ messages: [{ role: "user", parts: Array(5).fill({ text: "x" }) }] }).success).toBe(false);
        expect(chatSchema.safeParse({ messages: Array(51).fill(msg("x")) }).success).toBe(false);
    });
});
