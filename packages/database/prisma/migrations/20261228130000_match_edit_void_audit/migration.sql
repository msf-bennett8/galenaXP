ALTER TABLE "matches"
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "editedAt" TIMESTAMP(3),
  ADD COLUMN "editedBy" TEXT,
  ADD COLUMN "voidedAt" TIMESTAMP(3),
  ADD COLUMN "voidedBy" TEXT,
  ADD COLUMN "voidReason" TEXT;

CREATE INDEX "matches_tenantId_voidedAt_idx" ON "matches"("tenantId", "voidedAt");

CREATE TABLE "match_audit_logs" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
  "actorId" TEXT NOT NULL,
  "actorRole" TEXT NOT NULL,
  "matchId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "beforeJson" JSONB,
  "afterJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "match_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "match_audit_logs_tenantId_matchId_createdAt_idx"
  ON "match_audit_logs"("tenantId", "matchId", "createdAt");
