-- Phase L: lastActivityAt on tournaments + teams, list ordering by activity.
-- Expand-only: new column with default + backfill from updatedAt.

ALTER TABLE "tournaments" ADD COLUMN "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "teams" ADD COLUMN "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Backfill: existing rows reflect their historical last-modified time, not
-- the migration time. Then let Prisma's @default(now()) handle new rows.
UPDATE "tournaments" SET "lastActivityAt" = "updatedAt";
UPDATE "teams" SET "lastActivityAt" = "updatedAt";

CREATE INDEX "tournaments_tenantId_lastActivityAt_idx" ON "tournaments"("tenantId", "lastActivityAt");
CREATE INDEX "teams_tenantId_lastActivityAt_idx" ON "teams"("tenantId", "lastActivityAt");
