import { z } from "zod";

export const testimonialSchema = z.object({
  id: z.number(),
  name: z.string().min(1).max(255),
  role: z.string().min(1).max(255),
  company: z.string().max(255),
  quote: z.string().min(1).max(5000),
  relationship: z.enum(["Colleague", "Client", "Manager"]),
  avatarUrl: z.string().max(500).nullable().optional(),
  linkedinUrl: z.string().url().max(500).nullable().optional(),
  displayOrder: z.number().default(0),
  createdAt: z.coerce.date(),
}).strict();

export const insertTestimonialApiSchema = z.object({
  name: z.string().min(1).max(255),
  role: z.string().min(1).max(255),
  company: z.string().max(255).default(""),
  quote: z.string().min(1).max(5000),
  relationship: z.enum(["Colleague", "Client", "Manager"]).default("Colleague"),
  avatarUrl: z.string().max(500).optional().nullable().transform(v => v === "" ? null : v),
  linkedinUrl: z.string().url().max(500).optional().nullable()
    .or(z.literal("").transform(() => null)), displayOrder: z.number().default(0),
});

export const guestbookSchema = z.object({
  id: z.number(),
  name: z.string().min(1).max(255),
  content: z.string().min(1).max(5000),
  email: z.string().email().max(255).nullish(),
  isApproved: z.boolean(),
  reactions: z.record(z.string(), z.number()).default({}),
  createdAt: z.coerce.date(),
}).strict();

export const insertGuestbookApiSchema = z.object({
  name: z.string().min(1).max(255),
  content: z.string().min(1).max(5000),
  email: z.string().email().max(255).nullish(),
});

export type Testimonial = z.infer<typeof testimonialSchema>;

export type InsertTestimonial = z.infer<typeof insertTestimonialApiSchema>;

export type GuestbookEntry = z.infer<typeof guestbookSchema>;

export type InsertGuestbookEntry = z.infer<typeof insertGuestbookApiSchema>;

export const updateTestimonialSchema = z.object({
  name: z.string().min(1).max(255),
  role: z.string().min(1).max(255),
  company: z.string().max(255),
  quote: z.string().min(1).max(5000),
  relationship: z.enum(["Colleague", "Client", "Manager"]),
  avatarUrl: z.string().max(500).nullable().transform(v => v === "" ? null : v),
  linkedinUrl: z.string().url().max(500).nullable().or(z.literal("").transform(() => null)),
  displayOrder: z.number(),
}).partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field must be provided" }
);

export function isTestimonial(obj: unknown): obj is Testimonial {
  return testimonialSchema.safeParse(obj).success;
}

export function isGuestbookEntry(obj: unknown): obj is GuestbookEntry {
  return guestbookSchema.safeParse(obj).success;
}
