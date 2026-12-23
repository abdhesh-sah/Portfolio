import { Router } from "express";
import { articleReactionApiSchema, insertArticleApiSchema, updateArticleApiSchema, type Article } from "@portfolio/shared";
import { isAuthenticated, isAdmin, checkAuthStatus } from "../auth.js";
import { asyncHandler } from "../lib/async-handler.js";
import { parseIntParam } from "../lib/params.js";
import { z } from "zod";
import { cachePublic } from "../middleware/cache.js";
import { articleService } from "../services/article.service.js";
import { logger } from "../lib/logger.js";
import { recordAudit } from "../lib/audit.js";
import { redis } from "../lib/redis.js";

export const articlesRouter = Router();

// GET /articles - List all articles
articlesRouter.get(
    "/",
    asyncHandler(async (req, res) => {
        const isAdmin = await checkAuthStatus(req);
        let status = req.query.status as Article["status"] | undefined;

        if (!isAdmin) {
            status = "published";
            // Only cache public responses
            res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=60");
        } else {
            // Never cache responses containing drafts/secret content
            res.setHeader("Cache-Control", "no-store");
        }

        const paginationSchema = z.object({
            limit: z.coerce.number().int().min(1).max(100).optional().default(50),
            offset: z.coerce.number().int().min(0).optional().default(0),
        });
        const { limit, offset } = paginationSchema.parse(req.query);

        const articles = await articleService.getAll(status, limit, offset);
        res.json(articles);
    })
);

// GET /articles/search?q=<term> - Full-text search published articles
articlesRouter.get(
    "/search",
    cachePublic(60),
    asyncHandler(async (req, res) => {
        const q = (req.query.q as string) || "";
        if (!q.trim()) {
            res.json([]);
            return;
        }
        const results = await articleService.search(q);
        res.json(results);
    })
);

// GET /articles/:slug - Get article by slug
articlesRouter.get(
    "/:slug",
    cachePublic(300),
    asyncHandler(async (req, res) => {
        const slug = req.params.slug as string;
        const article = await articleService.getBySlug(slug);

        if (!article) {
            res.status(404).json({ success: false, message: "Article not found" });
            return;
        }

        const isAdmin = await checkAuthStatus(req);
        if (article.status !== "published" && !isAdmin) {
            res.setHeader("Cache-Control", "no-store");
            res.status(403).json({ success: false, message: "Access denied" });
            return;
        }

        if (isAdmin) {
            res.setHeader("Cache-Control", "no-store");
        }

        const relatedArticles = await articleService.getRelatedArticles(article.id);
        res.json({ ...article, relatedArticles });

        if (!isAdmin) {
            let ip = req.ip;
            
            // If IP is missing, generate a more unique fingerprint from headers
            if (!ip || ip === 'unknown') {
                const userAgent = req.headers['user-agent'] || 'unknown-ua';
                const xff = req.headers['x-forwarded-for'] || 'no-xff';
                // Use a coarse timestamp (hourly) to balance uniqueness and cache utility
                const hourlyBucket = Math.floor(Date.now() / 3600000);
                const fingerprintRaw = `${userAgent}-${xff}-${hourlyBucket}`;
                
                const { createHash } = await import("crypto");
                ip = `fp_${createHash("sha256").update(fingerprintRaw).digest("hex").substring(0, 16)}`;
            }

            const viewKey = `article_view:${article.id}:${ip}`;

            // Fire-and-forget: don't await, don't block response
            (async () => {
                try {
                    let hasViewed = false;
                    if (redis) {
                        // Set key only if it doesn't exist, expire in 1 hour
                        const result = await redis.set(viewKey, '1', 'EX', 3600, 'NX');
                        hasViewed = result === null;
                    }
                    if (!hasViewed) {
                        await articleService.incrementViewCount(article.id);
                    }
                } catch (err) {
                    logger.error({ context: "article", id: article.id, error: err }, "Failed to increment view count");
                }
            })();
        }
    })
);

// POST /articles - Create article
articlesRouter.post(
    "/",
    isAuthenticated,
    isAdmin,
    asyncHandler(async (req, res) => {
        const data = insertArticleApiSchema.parse(req.body);
        if (data.content && (!data.readTimeMinutes || data.readTimeMinutes === 0)) {
            data.readTimeMinutes = Math.max(1, Math.ceil(data.content.split(/\s+/).length / 200));
        }
        const article = await articleService.create(data);
        recordAudit("CREATE", "article", article.id, null, data as Record<string, unknown>);
        res.status(201).json({
            success: true,
            message: "Article created successfully",
            data: article
        });
    })
);

// POST /articles/bulk-delete - Bulk delete articles
articlesRouter.post(
    "/bulk-delete",
    isAuthenticated,
    isAdmin,
    asyncHandler(async (req, res) => {
        const { ids } = z.object({ ids: z.array(z.number()) }).parse(req.body);
        await articleService.bulkDelete(ids);
        recordAudit("DELETE", "article", undefined, { ids }, null);
        res.status(204).send();
    })
);

// PATCH /articles/:id - Update article
articlesRouter.patch(
    "/:id",
    isAuthenticated,
    isAdmin,
    asyncHandler(async (req, res) => {
        const id = parseIntParam(res, req.params.id, "article ID");
        if (id === null) return;
        const data = updateArticleApiSchema.parse(req.body);
        if (data.content && (!data.readTimeMinutes || data.readTimeMinutes === 0)) {
            data.readTimeMinutes = Math.max(1, Math.ceil(data.content.split(/\s+/).length / 200));
        }
        const article = await articleService.update(id, data);
        recordAudit("UPDATE", "article", id, null, data as Record<string, unknown>);
        res.json({
            success: true,
            message: "Article updated successfully",
            data: article
        });
    })
);

// DELETE /articles/:id - Delete article
articlesRouter.delete(
    "/:id",
    isAuthenticated,
    isAdmin,
    asyncHandler(async (req, res) => {
        const id = parseIntParam(res, req.params.id, "article ID");
        if (id === null) return;
        await articleService.delete(id);
        recordAudit("DELETE", "article", id, null, null);
        res.status(204).send();
    })
);

// POST /articles/:id/react - Add a reaction to an article
articlesRouter.post(
    "/:id/react",
    asyncHandler(async (req, res) => {
        const id = parseIntParam(res, req.params.id, "article ID");
        if (id === null) return;
        
        const { emoji } = articleReactionApiSchema.parse(req.body);
        const article = await articleService.addReaction(id, emoji);

        res.json({
            success: true,
            message: "Reaction added",
            data: article.reactions
        });
    })
);
