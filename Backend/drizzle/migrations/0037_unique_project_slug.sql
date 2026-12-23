-- Deduplicate any existing duplicate project slugs before creating the unique index
WITH duplicates AS (
  SELECT id, slug, ROW_NUMBER() OVER (PARTITION BY slug ORDER BY id) AS rn
  FROM "projects"
)
UPDATE "projects" p
SET "slug" = d.slug || '-' || d.id
FROM duplicates d
WHERE p.id = d.id AND d.rn > 1;--> statement-breakpoint

DROP INDEX IF EXISTS "projects_slug_idx";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "projects_slug_idx" ON "projects" USING btree ("slug");
