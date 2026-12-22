import { z } from "zod";

// Note: Internal table schemas are NOT exported to avoid leaking DB structure.

export const scopeRequestSchema = z.object({
  id: z.number(),
  name: z.string().min(1).max(255),
  email: z.string().email().max(255),
  description: z.string().min(10).max(5000),
  projectType: z.string().max(100).nullable().optional(),
  features: z.array(z.string().max(100)).default([]),
  estimation: z.object({
    summary: z.string(),
    hours: z.object({ min: z.number(), max: z.number() }),
    cost: z.object({ min: z.number(), max: z.number(), currency: z.string() }),
    milestones: z.array(z.object({ title: z.string(), duration: z.string(), description: z.string() })),
    techSuggestions: z.array(z.string()),
  }).nullable().optional(),
  status: z.enum(["pending", "processing", "completed", "failed"]),
  error: z.string().nullable().optional(),
  completedAt: z.coerce.date().nullable().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
}).strict();

export const insertScopeRequestApiSchema = z.object({
  name: z.string().min(1).max(255),
  email: z.string().email().max(255),
  description: z.string().min(10).max(5000),
  projectType: z.string().max(100).optional(),
  features: z.array(z.string().max(100)).default([]),
});

// ================= TYPESCRIPT TYPES =================

export type ScopeRequest = z.infer<typeof scopeRequestSchema>;

export type InsertScopeRequest = z.infer<typeof insertScopeRequestApiSchema>;
