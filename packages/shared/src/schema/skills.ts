import { z } from "zod";

export const skillSchema = z.object({
  id: z.number(),
  name: z.string().min(1).max(100),
  category: z.string().min(1).max(100),
  status: z.enum(["Core", "Advanced", "Learning"]),
  icon: z.string().max(100),
  description: z.string().max(1000),
  proof: z.string().max(1000),
  mastery: z.number(),
  x: z.number(),
  y: z.number(),
  endorsements: z.number().int().nonnegative().default(0),
}).strict();

export const insertSkillApiSchema = z.object({
  name: z.string().min(1).max(100),
  category: z.string().min(1).max(100),
  status: z.enum(["Core", "Advanced", "Learning"]).default("Core"),
  icon: z.string().max(100).default("Code"),
  description: z.string().max(1000).default(""),
  proof: z.string().max(1000).default(""),
  mastery: z.number().min(0).max(100).default(0),
  x: z.number().default(50),
  y: z.number().default(50),
  endorsements: z.number().default(0),
}).strict();

export const skillConnectionSchema = z.object({
  id: z.number(),
  fromSkillId: z.number(),
  toSkillId: z.number(),
});

export const mindsetSchema = z.object({
  id: z.number(),
  title: z.string().min(1).max(255),
  description: z.string().max(5000),
  icon: z.string().max(100),
  tags: z.array(z.string()).default([]),
}).strict();

export const insertMindsetApiSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(5000).default(""),
  icon: z.string().max(100).default("Brain"),
  tags: z.array(z.string()).default([]),
});

export const experienceSchema = z.object({
  id: z.number(),
  role: z.string().min(1).max(200),
  organization: z.string().min(1).max(200),
  period: z.string().max(100).nullish(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().nullish(),
  description: z.string().min(1).max(5000),
  type: z.string().max(100),
}).strict();

export const serviceSchema = z.object({
  id: z.number(),
  title: z.string().min(1).max(255),
  summary: z.string().min(1).max(5000),
  category: z.string().min(1).max(100),
  tags: z.array(z.string()).default([]),
  displayOrder: z.number().default(0),
  isFeatured: z.boolean().default(false),
  priceMin: z.number().int().positive().nullable().optional(),
  priceMax: z.number().int().positive().nullable().optional(),
  ctaUrl: z.string().max(500).nullable().optional(),
}).strict();

export const insertExperienceApiSchema = z.object({
  role: z.string().min(1).max(200),
  organization: z.string().min(1).max(200),
  period: z.string().max(100).nullable().optional(),
  startDate: z.string().or(z.date()),
  endDate: z.string().or(z.date()).nullable().optional(),
  description: z.string().min(1).max(5000),
  type: z.string().max(100).default("Experience"),
});

export const insertServiceApiSchema = z.object({
  title: z.string().min(1).max(255),
  summary: z.string().min(1).max(5000),
  category: z.string().min(1).max(100),
  tags: z.array(z.string()).default([]),
  displayOrder: z.number().default(0),
  isFeatured: z.boolean().default(false),
  priceMin: z.number().int().positive().nullable().optional(),
  priceMax: z.number().int().positive().nullable().optional(),
  ctaUrl: z.string().max(500).nullable().optional(),
});

export type Skill = z.infer<typeof skillSchema>;

export type SkillConnection = z.infer<typeof skillConnectionSchema>;

export type Experience = z.infer<typeof experienceSchema>;

export type Service = z.infer<typeof serviceSchema>;

export type Mindset = z.infer<typeof mindsetSchema>;

export type InsertSkillConnection = { id?: number; fromSkillId: number; toSkillId: number; };

export type InsertSkill = z.infer<typeof insertSkillApiSchema>;

export type InsertExperience = z.infer<typeof insertExperienceApiSchema>;

export type InsertService = z.infer<typeof insertServiceApiSchema>;

export type InsertMindset = z.infer<typeof insertMindsetApiSchema>;

const nonEmptyUpdate = <T extends Record<string, unknown>>(data: T) => Object.keys(data).length > 0;
const nonEmptyUpdateMessage = { message: "At least one field must be provided" };

export const updateSkillSchema = z.object({
  name: z.string().min(1).max(100),
  category: z.string().min(1).max(100),
  status: z.enum(["Core", "Advanced", "Learning"]),
  icon: z.string().max(100),
  description: z.string().max(1000),
  proof: z.string().max(1000),
  mastery: z.number().min(0).max(100),
  x: z.number(),
  y: z.number(),
  endorsements: z.number(),
}).strict().partial().refine(nonEmptyUpdate, nonEmptyUpdateMessage);

export const updateExperienceSchema = z.object({
  role: z.string().min(1).max(200),
  organization: z.string().min(1).max(200),
  period: z.string().max(100).nullable(),
  startDate: z.string().or(z.date()),
  endDate: z.string().or(z.date()).nullable(),
  description: z.string().min(1).max(5000),
  type: z.string().max(100),
}).partial().refine(nonEmptyUpdate, nonEmptyUpdateMessage);

export const updateServiceSchema = z.object({
  title: z.string().min(1).max(255),
  summary: z.string().min(1).max(5000),
  category: z.string().min(1).max(100),
  tags: z.array(z.string()),
  displayOrder: z.number(),
  isFeatured: z.boolean(),
  priceMin: z.number().int().positive().nullable(),
  priceMax: z.number().int().positive().nullable(),
  ctaUrl: z.string().max(500).nullable(),
}).partial().refine(nonEmptyUpdate, nonEmptyUpdateMessage);

export const updateMindsetSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(5000),
  icon: z.string().max(100),
  tags: z.array(z.string()),
}).partial().refine(nonEmptyUpdate, nonEmptyUpdateMessage);

export function isSkill(obj: unknown): obj is Skill {
  return skillSchema.safeParse(obj).success;
}

export function isExperience(obj: unknown): obj is Experience {
  return experienceSchema.safeParse(obj).success;
}

export function isMindset(obj: unknown): obj is Mindset {
  return mindsetSchema.safeParse(obj).success;
}
