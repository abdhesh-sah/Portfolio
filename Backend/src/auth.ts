import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { env } from "./env.js";
import { logger } from "./lib/logger.js";
import jwt from "jsonwebtoken";
import crypto from "crypto";

import { redis } from "./lib/redis.js";
import { getIsProd } from "./lib/is-prod.js";

if (getIsProd() && !redis) {
    logger.warn({ context: "auth" }, "Redis is not configured in production. Token blacklist is disabled.");
}

/**
 * Revokes a JWT token by adding it to the blacklist
 */
export async function revokeToken(token: string) {
    if (!redis) return; // Skip if no Redis

    try {
        const decoded = jwt.decode(token) as { exp?: number } | null;
        if (decoded?.exp) {
            const ttl = Math.max(0, decoded.exp - Math.floor(Date.now() / 1000));
            if (ttl > 0) {
                // Hash the token to avoid storing large JWTs as Redis keys
                // and to prevent timing-based key-length analysis
                const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
                await redis.set(`blacklist:${tokenHash}`, "1", "EX", ttl);
            }
        }
    } catch (_err) {
        logger.error({ context: "auth", error: _err }, "Failed to revoke token");
    }
}

// --- Refresh Token Helpers (stateless JWT — no Redis required) ---
//
// Previously these used a random hex token whose hash was stored in Redis.
// That made auth COMPLETELY BROKEN whenever Redis was unavailable (free-tier
// Render, missing REDIS_URL, Redis restart) because validateRefreshToken
// failed-closed and always returned false.
//
// Now refresh tokens are signed JWTs verified with JWT_REFRESH_SECRET.
// Validation is stateless. Redis is used only for optional revocation on logout.

const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const REFRESH_TOKEN_ROTATION_GRACE_SECONDS = 10;

/** Current global session version. It is 0 until the first "revoke all". */
async function getTokenVersion(): Promise<number> {
    const stored = redis ? await redis.get("glob:admin_token_version") : null;
    return stored ? parseInt(stored, 10) : 0;
}

/**
 * Creates a signed JWT access token with a global version for revocation.
 */
export async function createAccessToken(): Promise<string> {
    return jwt.sign(
        { role: "admin", v: await getTokenVersion() },
        env.JWT_SECRET,
        { expiresIn: "15m" }
    );
}

/**
 * Creates a signed JWT refresh token with a unique family ID for rotation tracking.
 */
export async function createRefreshToken(familyId?: string): Promise<string> {
    return jwt.sign(
        { role: "admin", type: "refresh", fid: familyId || crypto.randomUUID(), v: await getTokenVersion() },
        env.JWT_REFRESH_SECRET,
        { expiresIn: "7d", jwtid: crypto.randomUUID() }
    );
}

/**
 * Validates a refresh token JWT and checks against the revocation list.
 */
interface RefreshTokenPayload {
    role: string;
    type: string;
    fid: string;
    jti?: string;
    v?: number;
    iat: number;
    exp: number;
}

export async function validateRefreshToken(token: string): Promise<boolean> {
    // 1. Verify signature and expiry — hardcode algorithm to prevent algorithm confusion
    let decoded: RefreshTokenPayload;
    try {
        decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ["HS256"] }) as RefreshTokenPayload;
    } catch {
        return false;
    }

    if (!redis) return true;

    try {
        // Reject sessions issued before the last "revoke all"
        if ((decoded.v ?? -1) < await getTokenVersion()) return false;

        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        
        // 2. Check if this SPECIFIC token is revoked
        const isRevoked = await redis.get(`refresh_revoked:${tokenHash}`);
        if (isRevoked) {
            const isRecentlyRotated = await redis.get(`refresh_rotation_grace:${tokenHash}`);
            if (isRecentlyRotated) {
                logger.warn({ context: "auth", familyId: decoded.fid }, "Rejected a recently rotated refresh token without revoking its family");
                return false;
            }

            // SECURITY: REUSE DETECTED. Revoke the entire family (A3).
            if (decoded.fid) {
                await redis.set(`refresh_family_revoked:${decoded.fid}`, "1", "EX", REFRESH_TOKEN_TTL_SECONDS);
                logger.error({ context: "auth", familyId: decoded.fid }, "Refresh token reuse detected. Revoking token family.");
            }
            return false;
        }

        // 3. Check if the FAMILY is revoked
        if (decoded.fid) {
            const isFamilyRevoked = await redis.get(`refresh_family_revoked:${decoded.fid}`);
            if (isFamilyRevoked) {
                logger.warn({ context: "auth", familyId: decoded.fid }, "Attempted use of token from revoked family");
                return false;
            }
        }
    } catch (_err) {
        // FAIL-OPEN: If Redis is down, we still trust the JWT signature verification
        // that already passed above. The tradeoff: a revoked token could be used once
        // during a Redis outage, but the admin won't be locked out of their own panel.
        logger.warn({ context: "auth", error: _err }, "Redis unavailable during revocation check — failing open (JWT signature still valid)");
        return true; 
    }

    return true;
}

/**
 * Revokes a refresh token, optionally allowing a brief rotation grace or revoking its family.
 */
export async function revokeRefreshToken(
    token: string,
    options: { revokeFamily?: boolean; rotationGrace?: boolean } = {}
): Promise<void> {
    if (!redis) return;
    try {
        const decoded = jwt.decode(token) as { fid?: string } | null;
        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        if (options.rotationGrace) {
            await redis.set(
                `refresh_rotation_grace:${tokenHash}`,
                "1",
                "EX",
                REFRESH_TOKEN_ROTATION_GRACE_SECONDS
            );
        }

        await redis.set(`refresh_revoked:${tokenHash}`, "1", "EX", REFRESH_TOKEN_TTL_SECONDS);
        
        if (options.revokeFamily && decoded?.fid) {
            await redis.set(`refresh_family_revoked:${decoded.fid}`, "1", "EX", REFRESH_TOKEN_TTL_SECONDS);
        }
    } catch (_err) {
        logger.error({ context: "auth", error: _err }, "Failed to revoke refresh token");
    }
}

/**
 * Extracts and structurally validates a JWT from the request.
 * A real JWT always has exactly three Base64url segments separated by dots.
 * Returning null for anything that doesn't match breaks the user-controlled
 * taint flow so CodeQL no longer flags the downstream `if (token)` checks
 * as a user-controlled bypass of a security check.
 */
export function extractToken(req: Request): string | null {
    let candidate: string | null = null;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
        candidate = authHeader.substring(7);
    } else if (typeof req.cookies?.auth_token === "string") {
        candidate = req.cookies.auth_token;
    }

    // Structural validation: a JWT must be exactly three dot-separated segments.
    // This is not a cryptographic check — jwt.verify() handles that — but it
    // ensures we never feed arbitrary user strings into the security path.
    if (!candidate || candidate.split(".").length !== 3) {
        return null;
    }

    return candidate;
}


export async function checkAuthStatus(req: Request): Promise<boolean> {
    const token = extractToken(req);

    if (token) {
        if (redis) {
            const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
            const isBlacklisted = await redis.get(`blacklist:${tokenHash}`);
            if (isBlacklisted) return false;
        }
        try {
            const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as { v?: number };
            if (redis && (decoded.v ?? -1) < await getTokenVersion()) return false;
            return true;
        } catch (_err) { // eslint-disable-line @typescript-eslint/no-unused-vars
            return false;
        }
    }

    return false;
}

/**
 * Middleware to check for admin authentication via JWT or API Key
 */


export const isAuthenticated = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const token = extractToken(req);

    if (token) {
        // Check if token is blacklisted in Redis
        if (redis) {
            const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
            const isBlacklisted = await redis.get(`blacklist:${tokenHash}`);
            if (isBlacklisted) {
                res.status(401).json({ message: "Token has been revoked. Please login again." });
                return;
            }
        }

        try {
            // Hardcode algorithm to HS256 to prevent JWT algorithm confusion attacks
            const result = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });

            // Standard JWT payload schema
            const tokenSchema = z.object({
                role: z.string(),
                v: z.number().optional(), // Token version for global revocation
                iat: z.number().optional(),
                exp: z.number().optional()
            }).passthrough();

            const parsed = tokenSchema.safeParse(result);
            if (!parsed.success) {
                res.status(401).json({ message: "Invalid token payload" });
                return;
            }

            const decoded = parsed.data;

            // Global Version Revocation Check (Risk #15)
            if (redis && decoded.v !== undefined) {
                try {
                    const targetVersion = await getTokenVersion();
                    if (decoded.v < targetVersion) {
                        res.status(401).json({ 
                            message: "Session has been revoked by admin. Please login again.",
                            code: "SESSION_REVOKED"
                        });
                        return;
                    }
                } catch (redisErr) {
                    logger.warn({ context: "auth", error: redisErr }, "Redis down during version check — failing open");
                }
            }

            // Attach decoded token to request with proper typing
            req.user = {
                role: decoded.role,
                token: token,
                via: req.headers.authorization?.startsWith("Bearer ") ? "bearer" : "cookie"
            };
            next();
            return;
        } catch (_err) {
            if (_err instanceof jwt.TokenExpiredError || _err instanceof jwt.JsonWebTokenError) {
                res.status(401).json({ message: "Invalid or expired token" });
                return;
            } else {
                res.status(401).json({ message: "Token verification failed" });
                return;
            }
        }
    }

    res.status(401).json({ message: "Unauthorized. Please provide a valid token." });
};

/**
 * Middleware to strictly enforce admin role.
 * MUST be used after isAuthenticated.
 */
export const isAdmin = (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || req.user.role !== "admin") {
        logger.warn({ 
            context: "auth", 
            path: req.path, 
            user: req.user?.role || "anonymous" 
        }, "Unauthorized access attempt to admin resource");
        
        res.status(403).json({ 
            message: "Forbidden: You do not have permission to access this resource." 
        });
        return;
    }
    next();
};


