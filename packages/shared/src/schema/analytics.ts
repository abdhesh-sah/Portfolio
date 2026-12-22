import { z } from "zod";

export const ANALYTICS_EVENT_TYPES = ["page_view", "project_view", "contact_form", "resume_download", "vital"] as const;

export const analyticsSchema = z.object({
  id: z.number(),
  type: z.enum(ANALYTICS_EVENT_TYPES),
  targetId: z.number().nullable().optional(),
  path: z.string().max(500),
  browser: z.string().max(100).nullable().optional(),
  os: z.string().max(100).nullable().optional(),
  device: z.string().max(50).nullable().optional(),
  country: z.string().max(100).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  createdAt: z.coerce.date(),
}).strict();

export const insertAnalyticsSchema = z.object({
  type: z.enum(ANALYTICS_EVENT_TYPES),
  targetId: z.number().nullable().optional(),
  path: z.string().max(500),
  browser: z.string().max(100).nullable().optional(),
  os: z.string().max(100).nullable().optional(),
  device: z.string().max(50).nullable().optional(),
  country: z.string().max(100).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  referral: z.string().max(255).nullable().optional(),
});

export type Analytics = z.infer<typeof analyticsSchema>;

export type InsertAnalytics = z.infer<typeof insertAnalyticsSchema>;
