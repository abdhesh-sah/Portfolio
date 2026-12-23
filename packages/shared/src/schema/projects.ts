import { z } from "zod";
import { isValidUrl } from "./common.js";

export const projectSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1),
  slug: z.string().default(""),
  description: z.string(),
  longDescription: z.string().nullable(),
  techStack: z.array(z.string()),
  imageUrl: z.string().default(""),
  githubUrl: z.string().url().nullable().default(null),
  liveUrl: z.string().max(500).nullable().default(null),
  category: z.string().min(1).max(100),
  displayOrder: z.number().default(0),
  status: z.enum(["In Progress", "Completed", "Archived"]).default("Completed"),
  problemStatement: z.string().max(5000).nullable().default(null),
  motivation: z.string().max(5000).nullable().default(null),
  systemDesign: z.string().max(5000).nullable().default(null),
  challenges: z.string().max(5000).nullable().default(null),
  learnings: z.string().max(5000).nullable().default(null),
  isFlagship: z.boolean().default(false),
  isHidden: z.boolean().default(false),
  impact: z.string().max(5000).nullable().default(null),
  role: z.string().max(5000).nullable().default(null),
  imageAlt: z.string().max(500).nullable().default(null),
  viewCount: z.number().int().default(0),
  healthCheckUrl: z.string().url().nullable().optional(),
  summary: z.string().max(500).nullable().default(null),
  createdAt: z.coerce.date().nullable().optional(),
  updatedAt: z.coerce.date().nullable().optional(),
}).strict();

export const insertProjectApiSchema = z.object({
  title: z.string().min(1).max(255),
  slug: z.string().min(3).max(100).regex(/^[a-z0-9-]+$/, "invalid slug: only lowercase letters, numbers and hyphens allowed"),
  description: z.string().min(1).max(5000),
  longDescription: z.string().nullable().optional(),
  techStack: z.array(z.string().max(100)).default([]),
  imageUrl: z.string().max(500).refine(v => isValidUrl(v), { message: "Invalid url" }),
  githubUrl: z.string().max(500).nullable().optional(),
  liveUrl: z.string().max(500).nullable().optional(),
  category: z.string().min(1).max(100),
  status: z.enum(["In Progress", "Completed", "Archived"]).default("Completed"),
  problemStatement: z.string().max(5000).nullable().optional(),
  motivation: z.string().max(5000).nullable().optional(),
  systemDesign: z.string().max(5000).nullable().optional(),
  challenges: z.string().max(5000).nullable().optional(),
  learnings: z.string().max(5000).nullable().optional(),
  isFlagship: z.boolean().default(false).optional(),
  isHidden: z.boolean().default(false).optional(),
  impact: z.string().max(5000).nullable().optional(),
  role: z.string().max(5000).nullable().optional(),
  imageAlt: z.string().max(500).nullable().optional(),
  healthCheckUrl: z.string().max(500).nullable().optional().refine(v => isValidUrl(v), { message: "Invalid url" }),
  summary: z.string().max(500).nullable().optional(),
});

export type Project = z.infer<typeof projectSchema>;

export type InsertProject = z.infer<typeof insertProjectApiSchema>;

// Update schemas — omit .default() so partial updates only modify fields actually sent
export const updateProjectSchema = z.object({
  title: z.string().min(1).max(255),
  slug: z.string().min(3).max(100).regex(/^[a-z0-9-]+$/, "invalid slug: only lowercase letters, numbers and hyphens allowed"),
  description: z.string().min(1).max(5000),
  longDescription: z.string().nullable(),
  techStack: z.array(z.string().max(100)),
  imageUrl: z.string().max(500).refine(v => isValidUrl(v), { message: "Invalid url" }),
  githubUrl: z.string().max(500).nullable(),
  liveUrl: z.string().max(500).nullable(),
  category: z.string().min(1).max(100),
  status: z.enum(["In Progress", "Completed", "Archived"]),
  problemStatement: z.string().max(5000).nullable(),
  motivation: z.string().max(5000).nullable(),
  systemDesign: z.string().max(5000).nullable(),
  challenges: z.string().max(5000).nullable(),
  learnings: z.string().max(5000).nullable(),
  isFlagship: z.boolean(),
  isHidden: z.boolean(),
  impact: z.string().max(5000).nullable(),
  role: z.string().max(5000).nullable(),
  imageAlt: z.string().max(500).nullable(),
  healthCheckUrl: z.string().max(500).nullable().refine(v => isValidUrl(v), { message: "Invalid url" }),
  summary: z.string().max(500).nullable(),
}).partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field must be provided" }
);

// ================= TYPE GUARDS =================

export function isProject(obj: unknown): obj is Project {
  return projectSchema.safeParse(obj).success;
}

// ================= MF-2: Code Review Schemas =================
export const codeReviewSchema = z.object({
  id: z.number(),
  projectId: z.number(),
  content: z.string(),
  badges: z.array(z.string()).default([]),
  status: z.enum(["pending", "processing", "completed", "failed"]),
  error: z.string().nullable().optional(),
  createdAt: z.coerce.date(),
});

export type CodeReview = z.infer<typeof codeReviewSchema>;

// ================= MF-3: Case Study Schemas =================
export const caseStudySchema = z.object({
  id: z.number(),
  projectId: z.number(),
  title: z.string(),
  slug: z.string(),
  content: z.string(),
  status: z.enum(["draft", "published"]),
  generatedAt: z.coerce.date().nullable().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export type CaseStudy = z.infer<typeof caseStudySchema>;

export const insertCaseStudyApiSchema = z.object({
  projectId: z.number(),
  title: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  content: z.string().min(1),
  status: z.enum(["draft", "published"]).default("draft"),
});
