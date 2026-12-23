import { type InferSelectModel, type InferInsertModel } from "drizzle-orm";
import { z } from "zod";
import { chatConversationsTable, subscribersTable } from "./tables.js";

// ================= DRIZZLE-ZOD BASE SCHEMAS =================
// Note: Internal table schemas are NOT exported to avoid leaking DB structure (A5).
// Use the manually defined API schemas instead.

export const auditLogSchema = z.object({
  id: z.number(),
  action: z.enum(["CREATE", "UPDATE", "DELETE", "LOGIN_SUCCESS", "LOGIN_FAILED", "LOGOUT", "OTHER"]),
  entity: z.string().min(1).max(50),
  entityId: z.number().nullable().optional(),
  userId: z.number().nullable().optional(),
  performedBy: z.string().max(255).nullable().optional(),
  ipAddress: z.string().max(45).nullable().optional(),
  userAgent: z.string().max(500).nullable().optional(),
  requestId: z.string().max(255).nullable().optional(),
  oldValues: z.record(z.string(), z.unknown()).nullable().optional(),
  newValues: z.record(z.string(), z.unknown()).nullable().optional(),
  createdAt: z.coerce.date(),
}).strict();

export const insertChatConversationApiSchema = z.object({
  sessionId: z.string().min(1).max(255),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1)
  })).min(1),
});

export const emailTemplateSchema = z.object({
  id: z.number(),
  name: z.string().min(1).max(255),
  subject: z.string().min(1).max(500),
  body: z.string().min(1).max(10000),
  createdAt: z.coerce.date(),
}).strict();

export const insertEmailTemplateApiSchema = z.object({
  name: z.string().min(1).max(255),
  subject: z.string().min(1).max(500),
  body: z.string().min(1).max(10000),
});

export const seoSettingsSchema = z.object({
  id: z.number(),
  pageSlug: z.string().min(1).max(100),
  metaTitle: z.string().min(1).max(60),
  metaDescription: z.string().min(1).max(160),
  ogTitle: z.string().max(255).nullable().optional(),
  ogDescription: z.string().nullable().optional(),
  ogImage: z.string().url().max(500).nullable().optional(),
  keywords: z.string().nullable().optional(),
  canonicalUrl: z.string().url().max(500).nullable().optional(),
  noindex: z.boolean().default(false),
  twitterCard: z.string().default("summary_large_image"),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const insertSeoSettingsApiSchema = z.object({
  pageSlug: z.string().min(1).max(100),
  metaTitle: z.string().min(1).max(60),
  metaDescription: z.string().min(1).max(160),
  ogTitle: z.string().max(255).nullable().optional(),
  ogDescription: z.string().nullable().optional(),
  ogImage: z.string().url().max(500).nullable().optional(),
  keywords: z.string().nullable().optional(),
  canonicalUrl: z.string().url().max(500).nullable().optional(),
  noindex: z.boolean().default(false),
  twitterCard: z.string().default("summary_large_image"),
});

export const updateSeoSettingsSchema = z.object({
  pageSlug: z.string().min(1).max(100),
  metaTitle: z.string().min(1).max(60),
  metaDescription: z.string().min(1).max(160),
  ogTitle: z.string().max(255).nullable(),
  ogDescription: z.string().nullable(),
  ogImage: z.string().url().max(500).nullable(),
  keywords: z.string().nullable(),
  canonicalUrl: z.string().url().max(500).nullable(),
  noindex: z.boolean(),
  twitterCard: z.string(),
}).partial();

export const subscriberSchema = z.object({
  id: z.number(),
  email: z.string().email().max(255),
  status: z.enum(["active", "unsubscribed"]).default("active"),
  source: z.string().max(100).nullable().optional(),
  createdAt: z.coerce.date(),
}).strict();

export const insertSubscriberApiSchema = z.object({
  email: z.string().email().max(255),
  source: z.string().max(100).optional(),
});

export type EmailTemplate = z.infer<typeof emailTemplateSchema>;

export type SeoSettings = z.infer<typeof seoSettingsSchema>;

export type AuditLog = z.infer<typeof auditLogSchema>;

export type InsertEmailTemplate = z.infer<typeof insertEmailTemplateApiSchema>;

export type InsertSeoSettings = z.infer<typeof insertSeoSettingsApiSchema>;

export type ChatConversation = InferSelectModel<typeof chatConversationsTable>;

export type Subscriber = InferSelectModel<typeof subscribersTable>;

export type InsertSubscriber = InferInsertModel<typeof subscribersTable>;

export type InsertSubscriberApi = z.infer<typeof insertSubscriberApiSchema>;

export function isEmailTemplate(obj: unknown): obj is EmailTemplate {
  return emailTemplateSchema.safeParse(obj).success;
}

export function isSeoSettings(obj: unknown): obj is SeoSettings {
  return seoSettingsSchema.safeParse(obj).success;
}

export function isAuditLog(obj: unknown): obj is AuditLog {
  return auditLogSchema.safeParse(obj).success;
}

export function isSubscriber(obj: unknown): obj is Subscriber {
  return subscriberSchema.safeParse(obj).success;
}
