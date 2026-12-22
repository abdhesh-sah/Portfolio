import { z } from "zod";
import { isValidUrl } from "./common.js";

// Common fields for Site Settings to avoid duplication
const siteSettingsBaseSchema = z.object({
  isOpenToWork: z.boolean(),
  availabilityStatus: z.string().max(255).nullish().transform(v => v === "" ? null : v),

  // Personal Branding
  personalName: z.string().max(255).nullish(),
  personalTitle: z.string().max(255).nullish(),
  personalBio: z.string().max(5000).nullish(),
  personalAvatar: z.string().max(500).nullable().optional().refine(isValidUrl, { message: "Invalid URL or path" }).or(z.literal("").transform(() => null)),
  resumeUrl: z.string().max(500).nullable().optional().refine(isValidUrl, { message: "Invalid URL or path" }).or(z.literal("").transform(() => null)),
  whyHireMeData: z.object({
    description: z.string(),
    skills: z.array(z.string()),
    stats: z.array(z.object({
      label: z.string(),
      value: z.string()
    }))
  }).nullable().optional(),
  aboutAvailability: z.string().max(255).nullish(),
  aboutDescription: z.string().max(10000).nullish(),
  aboutTechStack: z.array(z.string()).optional(),
  aboutTimeline: z.array(z.object({
    year: z.string(),
    title: z.string(),
    description: z.string()
  })).optional(),
  aboutInfoCards: z.array(z.object({
    icon: z.string(),
    label: z.string(),
    value: z.string(),
    color: z.enum(["cyan", "purple"]).optional()
  })).optional(),

  // Social Links (10 platforms)
  socialGithub: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialLinkedin: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialTwitter: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialInstagram: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialFacebook: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialYoutube: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialDiscord: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialStackoverflow: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialDevto: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialMedium: z.string().url().max(500).nullable().optional().or(z.literal("").transform(() => null)),
  socialEmail: z.string().email().max(255).nullable().optional().or(z.literal("").transform(() => null)),
  personalPhone: z.string().max(255).nullable().optional().or(z.literal("").transform(() => null)),
  locationText: z.string().max(255).nullable().optional(),

  // Hero Section
  heroGreeting: z.string().max(255).nullish(),
  heroBadgeText: z.string().max(255).nullish(),
  heroTaglines: z.array(z.string()).optional(),

  // Branding & Hero (Untangled)
  logoText: z.string().max(255).nullish(),
  heroHeadingLine1: z.string().max(255).nullish(),
  heroHeadingLine2: z.string().max(255).nullish(),

  // Hero CTAs
  heroCtaPrimary: z.string().max(255).nullish(),
  heroCtaPrimaryUrl: z.string().max(500).nullish().refine(isValidUrl, { message: "Invalid URL or path" }),
  heroCtaSecondary: z.string().max(255).nullish(),
  heroCtaSecondaryUrl: z.string().max(500).nullish().refine(isValidUrl, { message: "Invalid URL or path" }),

  // Appearance & Typography (Removed - Now controlled via index.css)

  // Navbar Configuration
  navbarLinks: z.array(z.object({
    label: z.string(),
    href: z.string(),
    icon: z.string().optional(),
  })).optional(),

  // Footer Configuration
  footerCopyright: z.string().max(255).nullish(),
  footerTagline: z.string().max(500).nullish(),

  // Section Ordering & Visibility
  sectionOrder: z.array(z.string()).optional(),
  sectionVisibility: z.record(z.string(), z.boolean()).nullish(),

  // Availability
  availabilitySlots: z.array(z.object({
    id: z.string(),
    startDate: z.string(),
    endDate: z.string(),
    status: z.enum(["available", "booked", "unavailable"]),
    label: z.string().optional(),
  })).optional(),

  // Feature Toggles
  featureBlog: z.boolean().optional(),
  featureGuestbook: z.boolean().optional(),
  featureTestimonials: z.boolean().optional(),
  featureServices: z.boolean().optional(),
  featurePlayground: z.boolean().optional(),

  // Chatbot
  chatbotGreeting: z.string().nullish(),

  // Section Headings
  aboutHeading: z.string().max(255).nullish(),
  projectsHeading: z.string().max(255).nullish(),
  skillsHeading: z.string().max(255).nullish(),
  whyHireMeHeading: z.string().max(255).nullish(),
  servicesHeading: z.string().max(255).nullish(),
  mindsetHeading: z.string().max(255).nullish(),
  practiceHeading: z.string().max(255).nullish(),
  experienceHeading: z.string().max(255).nullish(),
  testimonialsHeading: z.string().max(255).nullish(),
  guestbookHeading: z.string().max(255).nullish(),
  contactHeading: z.string().max(255).nullish(),
  blogHeading: z.string().max(255).nullish(),
});

export const siteSettingsSchema = siteSettingsBaseSchema.extend({
  id: z.number(),
  updatedAt: z.coerce.date(),
  singletonGuard: z.literal(1).optional(),
});

export const insertSiteSettingsApiSchema = siteSettingsBaseSchema.partial();

export type SiteSettings = z.infer<typeof siteSettingsSchema>;

export type InsertSiteSettings = z.infer<typeof insertSiteSettingsApiSchema>;
