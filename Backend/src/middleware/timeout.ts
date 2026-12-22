import { Request, Response, NextFunction } from "express";
import { logger } from "../lib/logger.js";

/**
 * Global Request Timeout Middleware
 * 
 * Enforces a 10-second timeout on all API requests to prevent hanging connections.
 * This protects the server from resource exhaustion due to slow external
 * dependencies or database queries.
 */

const REQUEST_TIMEOUT_MS = 10_000;
const SLOW_ROUTES = [
    "/api/v1/chat",
    "/api/v1/cover-letter",
    "/api/v1/admin/optimize-images",
];

export function timeoutGuard(req: Request, res: Response, next: NextFunction): void {
    const timeoutMs = SLOW_ROUTES.some(path => req.path.startsWith(path))
        ? 60_000
        : REQUEST_TIMEOUT_MS;

    const timer = setTimeout(() => {
        if (!res.headersSent) {
            logger.error({
                context: "timeout-guard",
                path: req.path,
                method: req.method,
                requestId: req.id,
                timeoutMs,
            }, `Request timed out after ${timeoutMs / 1000}s`);

            // Set flag so downstream handlers can check and abort slow operations
            req.timedout = true;

            res.status(503).json({
                error: {
                    message: "Request timed out. The server took too long to respond.",
                    status: 503,
                    context: "timeout"
                }
            });
        }
    }, timeoutMs);

    // Clear timeout when request finishes successfully so memory is freed instantly
    res.on("finish", () => {
        clearTimeout(timer);
    });

    // Clear timeout if client closes connection early
    res.on("close", () => {
        clearTimeout(timer);
        if (!res.writableEnded) {
            req.timedout = true;
        }
    });

    next();
}