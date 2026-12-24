import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        globals: true,
        environment: "node",
        include: ["src/**/*.test.ts"],
        exclude: ["src/**/*.integration.test.ts"],
        coverage: {
            provider: "v8",
            reporter: ["text", "html", "lcov"],
            include: [
                "src/services/**/*.ts",
                "src/lib/**/*.ts",
                "src/middleware/**/*.ts",
                "src/auth.ts",
            ],
            exclude: [
                "src/**/*.test.ts",
                "src/**/*.integration.test.ts",
                "src/index.ts",
                "src/db.ts",
                "src/lib/schema-bootstrap.ts",
                "src/lib/sync-seed.ts",
                "src/lib/cloudinary.ts",
                "src/lib/redis.ts",
                "src/lib/sse.ts",
                "src/lib/queue.ts",
                "src/repositories/**",
                "src/routes/**",
                "src/test/**",
                "src/seed.ts",
                "src/migrate.ts",
                "src/instrument.ts",
                "src/types/**",
                "src/workers/**",
            ],
        },
        setupFiles: ["./src/test/setup.ts"],
    },
});
