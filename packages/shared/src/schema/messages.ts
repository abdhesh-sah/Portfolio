import { z } from "zod";

export const messageSchema = z.object({
  id: z.number(),
  name: z.string().min(1).max(255),
  email: z.string().email().max(255),
  subject: z.string().max(500),
  message: z.string().min(1).max(5000),
  projectType: z.string().max(100).nullable().optional(),
  budget: z.string().max(100).nullable().optional(),
  timeline: z.string().max(100).nullable().optional(),
  attachmentUrl: z.string().max(500).nullable().optional(),
  attachmentName: z.string().max(255).nullable().optional(),
  retentionDate: z.coerce.date().nullable().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
  deletedAt: z.coerce.date().nullable().optional(),
  consentStatus: z.enum(["given", "pending", "declined", "withdrawn"]).default("pending"),
  consentGiven: z.boolean().default(false),
  createdAt: z.coerce.date(),
}).strict();

export const insertMessageApiSchema = z.object({
  name: z.string().min(1).max(255),
  email: z.string().email().max(255),
  subject: z.string().max(500),
  message: z.string().min(1).max(5000),
  projectType: z.string().max(100).optional(),
  budget: z.string().max(100).optional(),
  timeline: z.string().max(100).optional(),
  attachmentUrl: z.string().max(500).optional(),
  attachmentName: z.string().max(255).optional(),
  _bnt_id: z.string().optional(), // Honeypot field for spam prevention
});

export type Message = z.infer<typeof messageSchema>;

export type InsertMessage = z.infer<typeof insertMessageApiSchema>;

export function isMessage(obj: unknown): obj is Message {
  return messageSchema.safeParse(obj).success;
}
