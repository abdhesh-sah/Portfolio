import { pgTable, text, integer, varchar, timestamp, jsonb, real, boolean, serial, index, uniqueIndex, customType, check, unique } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { DEFAULT_SECTION_ORDER } from "./constants.js";
export { DEFAULT_SECTION_ORDER } from "./constants.js";

const tsvectorType = customType<{ data: string }>({
  dataType() {
    return 'tsvector';
  },
});

// ================= DATABASE TABLES =================

export const projectsTable = pgTable("projects", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }).notNull().unique(),
  description: text("description").notNull(),
  longDescription: text("longDescription"),
  techStack: jsonb("techStack").$type<string[]>().notNull(),
  imageUrl: varchar("imageUrl", { length: 500 }).notNull(),
  githubUrl: varchar("githubUrl", { length: 500 }),
  liveUrl: varchar("liveUrl", { length: 500 }),
  category: varchar("category", { length: 100 }).notNull(),
  displayOrder: integer("displayOrder").notNull().default(0),
  status: varchar("status", { length: 50 }).$type<"In Progress" | "Completed" | "Archived">().notNull().default("Completed"),
  problemStatement: text("problemStatement"),
  motivation: text("motivation"),
  systemDesign: text("systemDesign"),
  challenges: text("challenges"),
  learnings: text("learnings"),
  isFlagship: boolean("isFlagship").notNull().default(false),
  isHidden: boolean("isHidden").notNull().default(false),
  impact: text("impact"),
  role: text("role"),
  imageAlt: text("imageAlt"),
  viewCount: integer("viewCount").notNull().default(0),
  healthCheckUrl: varchar("healthCheckUrl", { length: 500 }),
  summary: text("summary"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
}, (table) => {
  return {
    categoryIdx: index("projects_category_idx").on(table.category),
    orderIdx: index("projects_order_idx").on(table.displayOrder),
    slugIdx: uniqueIndex("projects_slug_idx").on(table.slug),
  };
});

export const skillsTable = pgTable("skills", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  status: varchar("status", { length: 100 }).$type<"Core" | "Advanced" | "Learning">().notNull().default("Core"),
  icon: varchar("icon", { length: 100 }).notNull().default("Code"),
  description: text("description").notNull().default(""),
  proof: text("proof").notNull().default(""),
  mastery: integer("mastery").notNull().default(0),
  x: real("x").notNull().default(50),
  y: real("y").notNull().default(50),
  endorsements: integer("endorsements").notNull().default(0),
});

export const skillConnectionsTable = pgTable("skill_connections", {
  id: serial("id").primaryKey(),
  fromSkillId: integer("fromSkillId").notNull().references(() => skillsTable.id, { onDelete: "cascade" }),
  toSkillId: integer("toSkillId").notNull().references(() => skillsTable.id, { onDelete: "cascade" }),
}, (table) => {
  return {
    unq: unique("skill_connections_fromSkillId_toSkillId_unique").on(table.fromSkillId, table.toSkillId),
  };
});

export const experiencesTable = pgTable("experiences", {
  id: serial("id").primaryKey(),
  role: varchar("role", { length: 200 }).notNull(),
  organization: varchar("organization", { length: 200 }).notNull(),
  period: varchar("period", { length: 100 }),
  startDate: timestamp("startDate").notNull().defaultNow(),
  endDate: timestamp("endDate"), // Nullable for current roles
  description: text("description").notNull(),
  type: varchar("type", { length: 100 }).notNull().default("Experience"),
});

export const messagesTable = pgTable("messages", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  subject: varchar("subject", { length: 500 }).notNull().default(""),
  message: text("message").notNull(),
  projectType: varchar("projectType", { length: 100 }), // Optional for project inquiries
  budget: varchar("budget", { length: 100 }),
  timeline: varchar("timeline", { length: 100 }),
  attachmentUrl: varchar("attachmentUrl", { length: 500 }),
  attachmentName: varchar("attachmentName", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),

  // PII & Retention Support (MF-4)
  retentionDate: timestamp("retentionDate"), // When this record should be purged
  expiresAt: timestamp("expiresAt"), // When this record is considered "expired"
  deletedAt: timestamp("deletedAt"), // Soft delete
  consentStatus: varchar("consentStatus", { length: 50 }).$type<"given" | "pending" | "withdrawn" | "declined">().notNull().default("pending"),
  consentGiven: boolean("consentGiven").notNull().default(false),
}, (_table) => {
  return {
    consentCheck: check("messages_consent_consistency", sql`("consentStatus" = 'given' AND "consentGiven" = true) OR ("consentStatus" IN ('pending', 'declined', 'withdrawn') AND "consentGiven" = false)`),
  };
});

export const mindsetTable = pgTable("mindset", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  icon: varchar("icon", { length: 100 }).notNull().default("Brain"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
});

export const analyticsTable = pgTable("analytics", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 50 }).$type<"page_view" | "project_view" | "contact_form" | "resume_download" | "vital">().notNull(), // page_view, project_view, contact_form
  targetId: integer("targetId").references(() => projectsTable.id, { onDelete: "set null" }), // ID of project for project_view
  path: varchar("path", { length: 500 }).notNull(),
  browser: varchar("browser", { length: 100 }),
  os: varchar("os", { length: 100 }),
  device: varchar("device", { length: 50 }), // mobile, desktop
  country: varchar("country", { length: 100 }),
  city: varchar("city", { length: 100 }),
  referral: varchar("referral", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => {
  return {
    typeIdx: index("analytics_type_idx").on(table.type),
    createdIdx: index("analytics_created_at_idx").on(table.createdAt),
  };
});

export const guestbookTable = pgTable("guestbook", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  content: text("content").notNull(),
  email: varchar("email", { length: 255 }), // Optional
  isApproved: boolean("isApproved").notNull().default(false),
  reactions: jsonb("reactions").$type<Record<string, number>>().default({}),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const emailTemplatesTable = pgTable("email_templates", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull().unique(),
  subject: varchar("subject", { length: 500 }).notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const seoSettingsTable = pgTable("seo_settings", {
  id: serial("id").primaryKey(),
  pageSlug: varchar("pageSlug", { length: 100 }).notNull().unique(),
  metaTitle: varchar("metaTitle", { length: 60 }).notNull(),
  metaDescription: text("metaDescription").notNull(),
  ogTitle: varchar("ogTitle", { length: 255 }),
  ogDescription: text("ogDescription"),
  ogImage: varchar("ogImage", { length: 500 }),
  keywords: text("keywords"),
  canonicalUrl: varchar("canonicalUrl", { length: 500 }),
  noindex: boolean("noindex").default(false),
  twitterCard: varchar("twitter_card", { length: 50 }).default("summary_large_image"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export const articlesTable = pgTable("articles", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }).notNull().unique(),
  content: text("content").notNull(),
  excerpt: text("excerpt"),
  featuredImage: varchar("featuredImage", { length: 500 }),
  status: varchar("status", { length: 50 }).$type<"draft" | "published" | "archived">().notNull().default("draft"),
  publishedAt: timestamp("publishedAt"),
  viewCount: integer("viewCount").notNull().default(0),
  readTimeMinutes: integer("readTimeMinutes").notNull().default(0),
  metaTitle: varchar("metaTitle", { length: 255 }),
  metaDescription: text("metaDescription"),
  authorId: integer("authorId").references(() => usersTable.id, { onDelete: "set null" }), // Added FK constraint
  featuredImageAlt: text("featuredImageAlt"),
  reactions: jsonb("reactions").$type<Record<string, number>>().notNull().default({}),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
  searchVector: tsvectorType("search_vector"),
}, (table) => {
  return {
    statusIdx: index("articles_status_idx").on(table.status),
    slugIdx: index("articles_slug_idx").on(table.slug), // though unique, status filtering is common
    authorIdIdx: index("articles_authorId_idx").on(table.authorId),
  };
});

export const articleTagsTable = pgTable("article_tags", {
  id: serial("id").primaryKey(),
  articleId: integer("articleId").notNull().references(() => articlesTable.id, { onDelete: 'cascade' }),
  tag: varchar("tag", { length: 100 }).notNull(),
});

export const servicesTable = pgTable("services", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  summary: text("summary").notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  tags: jsonb("tags").$type<string[]>().notNull(),
  displayOrder: integer("displayOrder").notNull().default(0),
  isFeatured: boolean("isFeatured").notNull().default(false),
  priceMin: integer("priceMin"),
  priceMax: integer("priceMax"),
  ctaUrl: varchar("ctaUrl", { length: 500 }),
}, (table) => {
  return {
    categoryIdx: index("services_category_idx").on(table.category),
    orderIdx: index("services_order_idx").on(table.displayOrder),
  };
});

export const scopeRequestsTable = pgTable("scope_requests", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  description: text("description").notNull(),
  projectType: varchar("projectType", { length: 100 }),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  estimation: jsonb("estimation").$type<{
    summary: string;
    hours: { min: number; max: number };
    cost: { min: number; max: number; currency: string };
    milestones: { title: string; duration: string; description: string }[];
    techSuggestions: string[];
  }>(),
  status: varchar("status", { length: 50 }).$type<"pending" | "processing" | "completed" | "failed">().notNull().default("pending"),
  error: text("error"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

// ================= MF-2: AI PROJECT ANALYSIS =================
export const codeReviewsTable = pgTable("code_reviews", {
  id: serial("id").primaryKey(),
  projectId: integer("projectId").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  badges: jsonb("badges").$type<string[]>().notNull().default([]),
  status: varchar("status", { length: 50 }).$type<"pending" | "processing" | "completed" | "failed">().notNull().default("pending"),
  error: text("error"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => {
  return {
    processingIdx: index("code_reviews_processing_idx").on(table.projectId).where(sql`status = 'processing'`),
  };
});

// ================= MF-3: AUTO CASE STUDIES =================
export const caseStudiesTable = pgTable("case_studies", {
  id: serial("id").primaryKey(),
  projectId: integer("projectId").notNull().references(() => projectsTable.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }).notNull().unique(),
  content: text("content").notNull(),
  status: varchar("status", { length: 50 }).$type<"draft" | "published">().notNull().default("draft"),
  generatedAt: timestamp("generatedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

// ================= MF-5: SKETCHPAD =================
export const sketchpadSessionsTable = pgTable("sketchpad_sessions", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull().default("Untitled Session"),
  canvasData: jsonb("canvasData").$type<Record<string, unknown>>().default({}),
  status: varchar("status", { length: 50 }).$type<"active" | "archived">().notNull().default("active"),
  createdBy: varchar("createdBy", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export const readingListTable = pgTable("reading_list", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  url: varchar("url", { length: 500 }).notNull(),
  note: text("note"),
  type: varchar("type", { length: 50 }).$type<"article" | "video" | "book" | "other">().notNull().default("article"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const testimonialsTable = pgTable("testimonials", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  role: varchar("role", { length: 255 }).notNull(),
  company: varchar("company", { length: 255 }).notNull().default(""),
  quote: text("quote").notNull(),
  relationship: varchar("relationship", { length: 100 }).$type<"Colleague" | "Client" | "Manager">().notNull().default("Colleague"),
  avatarUrl: varchar("avatarUrl", { length: 500 }),
  linkedinUrl: varchar("linkedinUrl", { length: 500 }),
  displayOrder: integer("displayOrder").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => {
  return {
    orderIdx: index("testimonials_order_idx").on(table.displayOrder),
  };
});

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 255 }).notNull().unique(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }), // Added auth/authz support
  role: varchar("role", { length: 50 }).notNull().default("viewer"), // admin, author, viewer
  permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
  status: varchar("status", { length: 50 }).notNull().default("active"), // active, suspended, pending
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});

export const auditLogTable = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  action: varchar("action", { length: 20 }).notNull(),
  entity: varchar("entity", { length: 50 }).notNull(),
  entityId: integer("entity_id"),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
  performedBy: varchar("performed_by", { length: 255 }), // Name/Identifier of the user
  ipAddress: varchar("ip_address", { length: 45 }), // Supports IPv6
  userAgent: varchar("user_agent", { length: 500 }), // Added system tracing
  requestId: varchar("request_id", { length: 255 }), // Added system tracing
  oldValues: jsonb("old_values"),
  newValues: jsonb("new_values"),
  retentionUntil: timestamp("retention_until"), // Support data retention policies
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => {
  return {
    entityIdx: index("audit_log_entity_idx").on(table.entity),
    userIdIdx: index("audit_log_user_id_idx").on(table.userId),
    createdIdx: index("audit_log_created_at_idx").on(table.createdAt),
  };
});

export const siteSettingsTable = pgTable("site_settings", {
  id: serial("id").primaryKey(),
  isOpenToWork: boolean("isOpenToWork").notNull().default(true),
  availabilityStatus: varchar("availabilityStatus", { length: 255 }),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),

  // Personal Branding
  personalName: varchar("personalName", { length: 255 }).default("Your Name"),
  personalTitle: varchar("personalTitle", { length: 255 }).default("Full Stack Developer"),
  personalBio: text("personalBio").default("Passionate about building amazing products"),
  personalAvatar: varchar("personalAvatar", { length: 500 }),
  resumeUrl: varchar("resumeUrl", { length: 500 }),
  whyHireMeData: jsonb("whyHireMeData").$type<{ description: string; skills: string[]; stats: { label: string; value: string }[] }>(),
  aboutAvailability: varchar("aboutAvailability", { length: 255 }).default("Open to Work"),
  aboutDescription: text("aboutDescription").default("Building scalable web systems and analyzing complex algorithms."),
  aboutTechStack: jsonb("aboutTechStack").$type<string[]>().default(["React", "Node.js", "TypeScript", "PostgreSQL", "Tailwind"]),
  aboutTimeline: jsonb("aboutTimeline").$type<{ year: string; title: string; description: string }[]>().default([
    { year: "2024 - Present", title: "Advanced System Design", description: "Deep diving into distributed systems, Docker, and Microservices architecture." },
    { year: "2023", title: "Engineering Core", description: "Mastering Data Structures, Algorithms, and OOP at Tribhuvan University." },
    { year: "2022", title: "Hello World", description: "Started the journey with Python scripting and basic web development." }
  ]),
  aboutInfoCards: jsonb("aboutInfoCards").$type<{ icon: string; label: string; value: string; color?: "cyan" | "purple" }[]>().default([
    { icon: "GraduationCap", label: "Status", value: "B.E. Student" },
    { icon: "Code", label: "Focus Area", value: "Full Stack System Design", color: "purple" },
    { icon: "Cpu", label: "Hardware", value: "Electronics & Comms", color: "purple" },
    { icon: "Target", label: "Goal", value: "Software Engineer" }
  ]),

  // Social Links (10 platforms)
  socialGithub: varchar("socialGithub", { length: 500 }),
  socialLinkedin: varchar("socialLinkedin", { length: 500 }),
  socialTwitter: varchar("socialTwitter", { length: 500 }),
  socialInstagram: varchar("socialInstagram", { length: 500 }),
  socialFacebook: varchar("socialFacebook", { length: 500 }),
  socialYoutube: varchar("socialYoutube", { length: 500 }),
  socialDiscord: varchar("socialDiscord", { length: 500 }),
  socialStackoverflow: varchar("socialStackoverflow", { length: 500 }),
  socialDevto: varchar("socialDevto", { length: 500 }),
  socialMedium: varchar("socialMedium", { length: 500 }),
  socialEmail: varchar("socialEmail", { length: 255 }),
  personalPhone: varchar("personalPhone", { length: 255 }),
  locationText: varchar("locationText", { length: 255 }).default("Kathmandu, Nepal"),

  // Chatbot
  chatbotGreeting: text("chatbotGreeting").default("Hi there! I'm Abdhesh's AI assistant. How can I help you today?"),

  // Blog Section Heading
  blogHeading: varchar("blogHeading", { length: 255 }).default("Blog"),

  // Hero Section
  heroGreeting: varchar("heroGreeting", { length: 255 }).default("Hey, I am"),
  heroBadgeText: varchar("heroBadgeText", { length: 255 }).default("Available for work"),
  heroTaglines: jsonb("heroTaglines").$type<string[]>().default(["Building amazing products", "Solving complex problems"]),

  // Hero CTAs
  heroCtaPrimary: varchar("heroCtaPrimary", { length: 255 }).default("View My Work"),
  heroCtaPrimaryUrl: varchar("heroCtaPrimaryUrl", { length: 500 }).default("#projects"),
  heroCtaSecondary: varchar("heroCtaSecondary", { length: 255 }).default("Get In Touch"),
  heroCtaSecondaryUrl: varchar("heroCtaSecondaryUrl", { length: 500 }).default("#contact"),

  // Branding & Hero (Untangled)
  logoText: varchar("logoText", { length: 255 }).default("Portfolio.Dev"),
  heroHeadingLine1: varchar("heroHeadingLine1", { length: 255 }).default("Start building"),
  heroHeadingLine2: varchar("heroHeadingLine2", { length: 255 }).default("The Future"),

  // Navbar Configuration
  navbarLinks: jsonb("navbarLinks").$type<{ label: string; href: string; icon?: string }[]>().default([]),

  // Footer Configuration
  footerCopyright: varchar("footerCopyright", { length: 255 }).default("© 2024 Your Name. All rights reserved."),
  footerTagline: varchar("footerTagline", { length: 500 }).default("Building the future, one line of code at a time."),

  // Section Ordering & Visibility
  sectionOrder: jsonb("sectionOrder").$type<string[]>().default([...DEFAULT_SECTION_ORDER]),
  sectionVisibility: jsonb("sectionVisibility").$type<Record<string, boolean>>().default({
    hero: true, about: true, projects: true, skills: true, whyhireme: true,
    services: true, mindset: true, practice: true, experience: true,
    testimonials: true, guestbook: true, contact: true
  }),

  // Availability
  availabilitySlots: jsonb("availabilitySlots").$type<{ id: string; startDate: string; endDate: string; status: "available" | "booked" | "unavailable"; label?: string }[]>().default([]),

  // Feature Toggles
  featureBlog: boolean("featureBlog").notNull().default(true),
  featureGuestbook: boolean("featureGuestbook").notNull().default(true),
  featureTestimonials: boolean("featureTestimonials").notNull().default(true),
  featureServices: boolean("featureServices").notNull().default(true),
  featurePlayground: boolean("featurePlayground").notNull().default(false),

  // Section Headings
  aboutHeading: varchar("aboutHeading", { length: 255 }).default("About Me"),
  skillsHeading: varchar("skillsHeading", { length: 255 }).default("Technical Arsenal"),
  whyHireMeHeading: varchar("whyHireMeHeading", { length: 255 }).default("Why Hire Me"),
  servicesHeading: varchar("servicesHeading", { length: 255 }).default("What I Do"),
  mindsetHeading: varchar("mindsetHeading", { length: 255 }).default("Engineering Mindset"),
  projectsHeading: varchar("projectsHeading", { length: 255 }).default("Flagship Projects"),
  practiceHeading: varchar("practiceHeading", { length: 255 }).default("Disciplined Practice"),
  experienceHeading: varchar("experienceHeading", { length: 255 }).default("Professional Journey"),
  testimonialsHeading: varchar("testimonialsHeading", { length: 255 }).default("Client Feedback"),
  guestbookHeading: varchar("guestbookHeading", { length: 255 }).default("Guestbook"),
  contactHeading: varchar("contactHeading", { length: 255 }).default("Get In Touch"),
  singletonGuard: integer("singleton_guard").notNull().default(1).unique(),
}, (_table) => {
  return {
    singletonGuardCheck: check("site_settings_singleton_guard_check", sql`"singleton_guard" = 1`),
  };
});

export const chatConversationsTable = pgTable("chat_conversations", {
  id: serial("id").primaryKey(),
  sessionId: varchar("sessionId", { length: 255 }).notNull(),
  messages: jsonb("messages").$type<{ role: "user" | "assistant"; content: string }[]>().notNull().default([]),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const subscribersTable = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  status: varchar("status", { length: 50 }).$type<"active" | "unsubscribed">().notNull().default("active"),
  source: varchar("source", { length: 100 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
