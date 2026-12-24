import { Router } from "express";
import { asyncHandler } from "../lib/async-handler.js";
import { z } from "zod";
import { redis } from "../lib/redis.js";
import { db } from "../db.js";
import { projectsTable } from "@portfolio/shared/schema";
import { count } from "drizzle-orm";
import { isAuthenticated, isAdmin } from "../auth.js";

export const debugRouter = Router();

// GET /api/v1/debug/performance - Returns live performance metrics
debugRouter.get(
  "/performance",
  isAuthenticated,
  isAdmin,
  asyncHandler(async (req, res) => {
    const start = Date.now();
    
    // Simulate some DB activity
    await db.select({ value: count() }).from(projectsTable);
    
    // Check Redis connectivity/latency
    let redisLatency = 0;
    let cacheHits = 0;
    if (redis) {
      const redisStart = Date.now();
      await redis.ping();
      redisLatency = Date.now() - redisStart;
      
      // Get some stats from Redis if possible 
      const info = await redis.info('stats');
      const hitMatch = info.match(/keyspace_hits:(\d+)/);
      cacheHits = hitMatch ? parseInt(hitMatch[1]) : 0;
    }

    const totalLatency = Date.now() - start;

    res.json({
      success: true,
      metrics: {
        responseTime: totalLatency,
        redisLatency,
        cacheHits,
        uptime: process.uptime(),
        memory: process.memoryUsage().heapUsed,
        timestamp: Date.now()
      }
    });
  })
);

// POST /api/v1/debug/stress - Measures concurrent DB query latency
debugRouter.post(
  "/stress",
  isAuthenticated,
  isAdmin,
  asyncHandler(async (req, res) => {
    const { clients } = z.object({ clients: z.number().int().min(1).max(200).default(50) })
        .parse(req.body);

    const concurrency = Math.min(clients, 20);
    const results = await Promise.all(
        Array.from({ length: concurrency }).map(async () => {
            const start = Date.now();
            await db.select().from(projectsTable).limit(5);
            return Date.now() - start;
        })
    );

    const avgLatency = results.reduce((a, b) => a + b, 0) / results.length;

    res.json({
      success: true,
      message: `Executed ${concurrency} concurrent queries (requested ${clients}).`,
      metrics: {
        avgConcurrentLatency: Math.round(avgLatency * 100) / 100,
        status: avgLatency < 100 ? "Stable" : "Stressed",
        loadFactor: clients / 100
      }
    });
  })
);
