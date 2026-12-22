import { db } from "../db.js";
import { guestbookTable } from "@portfolio/shared";
import { eq, desc, sql } from "drizzle-orm";
import { logger } from "../lib/logger.js";
import { CacheService } from "../lib/cache.js";

import DOMPurify from "isomorphic-dompurify";

const FEATURE = "guestbook";
const LIST_NAMESPACE = "list";
const CACHE_TTL = 3600;
const APPROVED_PUBLIC_CACHE_VERSION = "approved-public-v2";
const LEGACY_APPROVED_CACHE_KEY = CacheService.key(FEATURE, LIST_NAMESPACE, "approved");
const PUBLIC_ENTRY_FIELDS = {
    id: guestbookTable.id,
    name: guestbookTable.name,
    content: guestbookTable.content,
    isApproved: guestbookTable.isApproved,
    reactions: guestbookTable.reactions,
    createdAt: guestbookTable.createdAt,
};

export class GuestbookService {
    private legacyApprovedCacheInvalidation: Promise<void> | null = null;

    async getMessages(onlyApproved = true) {
        if (onlyApproved) {
            if (!this.legacyApprovedCacheInvalidation) {
                this.legacyApprovedCacheInvalidation = CacheService.invalidate(LEGACY_APPROVED_CACHE_KEY);
            }
            await this.legacyApprovedCacheInvalidation;
        }

        const key = CacheService.key(FEATURE, LIST_NAMESPACE, onlyApproved ? APPROVED_PUBLIC_CACHE_VERSION : "all");

        return CacheService.getOrSet(key, CACHE_TTL, async () => {
            try {
                if (onlyApproved) {
                    const entries = await db.select(PUBLIC_ENTRY_FIELDS)
                        .from(guestbookTable)
                        .where(eq(guestbookTable.isApproved, true))
                        .orderBy(desc(guestbookTable.createdAt));
                    return entries.map(entry => ({ ...entry, email: null }));
                }

                return await db.select().from(guestbookTable).orderBy(desc(guestbookTable.createdAt));
            } catch (error) {
                logger.error({ context: "guestbook-service", error }, "Error fetching guestbook messages");
                throw error;
            }
        });
    }

    async addMessage(data: { name: string; content: string; email?: string }) {
        try {
            // XSS Prevention: Sanitize user input before database insertion
            const sanitizedName = DOMPurify.sanitize(data.name.trim());
            const sanitizedContent = DOMPurify.sanitize(data.content.trim());

            if (!sanitizedName) {
                const error = new Error("Name was stripped empty by sanitization or was empty") as Error & { status?: number };
                error.status = 400;
                throw error;
            }

            if (!sanitizedContent) {
                const error = new Error("Message content was stripped empty by sanitization or was empty") as Error & { status?: number };
                error.status = 400;
                throw error;
            }

            const [newMessage] = await db.insert(guestbookTable)
                .values({
                    name: sanitizedName,
                    content: sanitizedContent,
                    email: data.email?.trim(),
                    isApproved: false, // Auto-moderate: needs approval
                })
                .returning();

            try {
                await this.invalidateCache();
            } catch (err) {
                logger.error({ err }, "Failed to invalidate guestbook cache");
            }
            return newMessage;
        } catch (error) {
            logger.error({ context: "guestbook-service", error }, "Error adding guestbook message");
            throw error;
        }
    }

    async approveMessage(id: number) {
        try {
            const [approved] = await db.update(guestbookTable)
                .set({ isApproved: true })
                .where(eq(guestbookTable.id, id))
                .returning();

            try {
                await this.invalidateCache();
            } catch (err) {
                logger.error({ err, id }, "Failed to invalidate guestbook cache after approval");
            }
            return approved;
        } catch (error) {
            logger.error({ context: "guestbook-service", error }, "Error approving guestbook message");
            throw error;
        }
    }

    async addReaction(id: number, emoji: string) {
        try {
            // Using SQL for atomic increment of a nested JSONB field
            const [updated] = await db.update(guestbookTable)
                .set({
                    reactions: sql`jsonb_set(
                        reactions, 
                        ARRAY[${emoji}], 
                        (coalesce(reactions->>${emoji}, '0')::int + 1)::text::jsonb
                    )`
                })
                .where(sql`${guestbookTable.id} = ${id} AND ${guestbookTable.isApproved} = true`)
                .returning(PUBLIC_ENTRY_FIELDS);

            if (!updated) {
                const error = new Error("Approved guestbook entry not found") as Error & { status?: number };
                error.status = 404;
                throw error;
            }

            try {
                await this.invalidateCache();
            } catch (err) {
                logger.error({ err, id }, "Failed to invalidate guestbook cache after reaction");
            }
            return { ...updated, email: null };
        } catch (error) {
            logger.error({ context: "guestbook-service", error, id, emoji }, "Error adding reaction to guestbook message");
            throw error;
        }
    }

    async deleteMessage(id: number) {
        try {
            await db.delete(guestbookTable).where(eq(guestbookTable.id, id));
            try {
                await this.invalidateCache();
            } catch (err) {
                logger.error({ err, id }, "Failed to invalidate guestbook cache after deletion");
            }
            return true;
        } catch (error) {
            logger.error({ context: "guestbook-service", error }, "Error deleting guestbook message");
            throw error;
        }
    }

    private async invalidateCache() {
        const keyApproved = CacheService.key(FEATURE, LIST_NAMESPACE, APPROVED_PUBLIC_CACHE_VERSION);
        const keyAll = CacheService.key(FEATURE, LIST_NAMESPACE, "all");
        await CacheService.invalidate(LEGACY_APPROVED_CACHE_KEY, keyApproved, keyAll);
    }
}

export const guestbookService = new GuestbookService();
