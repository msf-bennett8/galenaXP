-- Phase T1: tournament shape (entrantType, playersPerTeam, numberOfTeams,
-- endDate, matchDays, notes) + TournamentRequest table.
-- Expand-only: all new columns defaulted or nullable.

ALTER TABLE "tournaments"
  ADD COLUMN "entrantType" TEXT NOT NULL DEFAULT 'both',
  ADD COLUMN "playersPerTeam" INTEGER,
  ADD COLUMN "numberOfTeams" INTEGER,
  ADD COLUMN "endDate" TIMESTAMP(3),
  ADD COLUMN "matchDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
  ADD COLUMN "notes" TEXT;

CREATE TABLE "tournament_requests" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
  "requesterId" TEXT NOT NULL,
  "requesterRole" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "date" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3),
  "matchDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
  "entryFee" INTEGER NOT NULL DEFAULT 0,
  "numberOfTeams" INTEGER,
  "playersPerTeam" INTEGER,
  "entrantType" TEXT NOT NULL DEFAULT 'both',
  "notes" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "decidedAt" TIMESTAMP(3),
  "decidedBy" TEXT,
  "rejectionReason" TEXT,
  "tournamentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tournament_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "tournament_requests_tenantId_status_createdAt_idx"
  ON "tournament_requests"("tenantId", "status", "createdAt");
CREATE INDEX "tournament_requests_tenantId_requesterId_idx"
  ON "tournament_requests"("tenantId", "requesterId");
ALTER TABLE "tournament_requests" ADD CONSTRAINT "tournament_requests_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
