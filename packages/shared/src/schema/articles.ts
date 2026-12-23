import { z } from "zod";

export const ARTICLE_REACTION_EMOJIS = ["🚀", "🔥", "💡", "❤️", "👏"] as const;

export const articleReactionEmojiSchema = z.enum(ARTICLE_REACTION_EMOJIS);

export const articleReactionApiSchema = z.object({ emoji: articleReactionEmojiSchema });

export const articleSchema = z.object({
  id: z.number(),
  title: z.string(),
  slug: z.string(),
  content: z.string(),
  excerpt: z.string().nullable().optional(),
  featuredImage: z.string().nullable().optional(),
  status: z.enum(["draft", "published", "archived"]),
  publishedAt: z.coerce.date().nullable(),
  viewCount: z.number(),
  readTimeMinutes: z.number(),
  metaTitle: z.string().nullable().optional(),
  metaDescription: z.string().nullable().optional(),
  authorId: z.number().nullable().optional(),
  featuredImageAlt: z.string().max(500).nullable().optional(),
  reactions: z.record(z.string(), z.number()).default({}),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  tags: z.array(z.string()).optional(),
}).strict();

export const articleWithRelatedSchema = articleSchema.extend({
  relatedArticles: z.array(articleSchema).optional(),
});

export const insertArticleApiSchema = z.object({
  title: z.string().min(1).max(255),
  slug: z.string().max(255).optional(),
  content: z.string().min(1),
  excerpt: z.string().nullable().optional(),
  featuredImage: z.string().url().max(500).nullable().optional(),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
  publishedAt: z.string().nullable().optional(),
  readTimeMinutes: z.number().default(0),
  metaTitle: z.string().max(255).nullable().optional(),
  metaDescription: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
  featuredImageAlt: z.string().max(500).nullable().optional(),
});

export const updateArticleApiSchema = z.object({
  title: z.string().min(1).max(255),
  slug: z.string().max(255),
  content: z.string().min(1),
  excerpt: z.string().nullable(),
  featuredImage: z.string().url().max(500).nullable(),
  status: z.enum(["draft", "published", "archived"]),
  publishedAt: z.string().nullable(),
  readTimeMinutes: z.number(),
  metaTitle: z.string().max(255).nullable(),
  metaDescription: z.string().nullable(),
  tags: z.array(z.string()),
  featuredImageAlt: z.string().max(500).nullable(),
}).partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field must be provided" }
);

export type Article = z.infer<typeof articleSchema>;

export type ArticleWithRelated = z.infer<typeof articleWithRelatedSchema>;

export type InsertArticle = z.infer<typeof insertArticleApiSchema>;

export const readingListSchema = z.object({
  id: z.number(),
  title: z.string().min(1).max(255),
  url: z.string().url().max(500),
  note: z.string().nullable().optional(),
  type: z.enum(["article", "video", "book", "other"]),
  createdAt: z.coerce.date(),
});

export const insertReadingListApiSchema = z.object({
  title: z.string().min(1).max(255),
  url: z.string().url().max(500),
  note: z.string().nullable().optional(),
  type: z.enum(["article", "video", "book", "other"]).default("article"),
});

export type ReadingList = z.infer<typeof readingListSchema>;

export type InsertReadingList = z.infer<typeof insertReadingListApiSchema>;

export const updateArticleSchema = updateArticleApiSchema;
