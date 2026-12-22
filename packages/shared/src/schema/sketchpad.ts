import { z } from "zod";

// ================= MF-5: Sketchpad Schemas =================
export const sketchpadSessionSchema = z.object({
  id: z.number(),
  title: z.string(),
  canvasData: z.record(z.string(), z.unknown()).default({}),
  status: z.enum(["active", "archived"]),
  createdBy: z.string().nullable().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export type SketchpadSession = z.infer<typeof sketchpadSessionSchema>;

export const insertSketchpadSessionApiSchema = z.object({
  title: z.string().min(1).max(255).default("Untitled Session"),
  createdBy: z.string().max(255).optional(),
});
