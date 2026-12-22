import type { Express } from "express";
import { Router } from "express";
import { registerProjectRoutes } from "./projects.js";
import { registerSkillRoutes } from "./skills.js";
import { registerExperienceRoutes } from "./experiences.js";
import { registerMessageRoutes } from "./messages.js";
import { registerMindsetRoutes } from "./mindset.js";
import { authRoutes } from "./auth.js";
import { registerUploadRoutes } from "./upload.js";
import { registerAnalyticsRoutes } from "./analytics.js";
import { registerEmailTemplateRoutes } from "./email-templates.js";
import { registerServiceRoutes } from "./services.js";
import seoRoutes from "./seo.js";
import { sitemapRoutes } from "./sitemap.js";
import { articlesRouter } from "./articles.js";
import { debugRouter } from "./debug.js";
import { registerTestimonialRoutes } from "./testimonials.js";
import { registerChatRoutes } from "./chat.js";
import { registerSettingsRoutes } from "./settings.js";
import { registerAdminRoutes } from "./admin.js";
import feedRoutes from "./feed.js";
import githubRoutes from "./github.js";
import guestbookRoutes from "./guestbook.js";
import auditLogRoutes from "./audit-log.js";
import scopeRoutes from "./scope.js";
import { registerReviewRoutes } from "./review.js";
import { registerCaseStudyRoutes } from "./case-studies.js";

import { registerSketchpadRoutes } from "./sketchpad.js";
import { registerCoverLetterRoutes } from "./cover-letter.js";

import subscribersRouter from "./subscribers.js";
import { testRouter } from "./test.js";
import ogRouter from "./og.js";

import searchRouter from "./search.js";
import readingListRouter from "./reading-list.js";
import express from "express";
import { csrfProtection } from "../middleware/csrf.js";
import { logger } from "../lib/logger.js";

export function registerRoutes(app: Express) {
  const v1Router = Router();

  // CSRF protection for all state-changing admin requests
  // Exclude /test (E2E setup) and public search routes
  v1Router.use((req, res, next) => {
    if (req.path.startsWith("/test") || req.path.startsWith("/search")) {
      return next();
    }
    return csrfProtection(req, res, next);
  });

  // Register all routes on the v1 router
  v1Router.use("/auth", authRoutes);
  v1Router.use("/seo", seoRoutes);
  v1Router.use("/sitemap", sitemapRoutes);
  v1Router.use("/articles", articlesRouter);
  v1Router.use("/feed", feedRoutes);
  v1Router.use("/github", githubRoutes);
  v1Router.use("/guestbook", guestbookRoutes);
  v1Router.use("/scope", scopeRoutes);
  v1Router.use("/", subscribersRouter);
  v1Router.use("/og", ogRouter);
  v1Router.use("/search", searchRouter);
  v1Router.use("/reading-list", readingListRouter);

  if (process.env.NODE_ENV === "test") {
    v1Router.use("/test", testRouter);
  }

  if (process.env.NODE_ENV !== "production") {
    v1Router.use("/debug", debugRouter);
  }


  // CSP violation reporting route
  v1Router.post(
    "/csp-report",
    express.json({ type: "application/csp-report" }),
    (req: express.Request, res: express.Response) => {
      logger.warn({ report: req.body }, "CSP Violation");
      res.status(204).end();
    }
  );

  // Register routes that use the functional registration pattern
  registerProjectRoutes(v1Router);
  registerSkillRoutes(v1Router);
  registerExperienceRoutes(v1Router);
  registerMessageRoutes(v1Router);
  registerMindsetRoutes(v1Router);
  registerServiceRoutes(v1Router);
  registerUploadRoutes(v1Router);
  registerAnalyticsRoutes(v1Router);
  registerEmailTemplateRoutes(v1Router);
  registerTestimonialRoutes(v1Router);
  registerChatRoutes(v1Router);
  registerSettingsRoutes(v1Router);
  registerAdminRoutes(v1Router);

  // MF-2: AI Project Analysis
  registerReviewRoutes(v1Router);
  // MF-3: Auto Case Studies
  registerCaseStudyRoutes(v1Router);

  // MF-5: Sketchpad
  registerSketchpadRoutes(v1Router);
  // MF-6: AI Cover Letter
  registerCoverLetterRoutes(v1Router);


  // Admin audit log
  v1Router.use("/admin", auditLogRoutes);

  // Main API versioning
  app.use("/api/v1", v1Router);
}
