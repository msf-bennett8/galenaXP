-- Phase A: Teams enhancement (kind, approval, expiry, colours, maxMembers, league link)
-- + Leagues + Fixtures + TeamApprovalLog + TournamentBracketMatch.
-- Expand-only: all new columns nullable or defaulted; no existing column altered/dropped.

-- Enums --------------------------------------------------------------------
CREATE TYPE "TeamKind" AS ENUM ('TOURNAMENT', 'LEAGUE');

-- Team: additive columns ---------------------------------------------------
ALTER TABLE "teams"
  ADD COLUMN "kind" "TeamKind" NOT NULL DEFAULT 'TOURNAMENT',
  ADD COLUMN "approvalStatus" TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "approvedAt" TIMESTAMP(3),
  ADD COLUMN "approvedBy" TEXT,
  ADD COLUMN "rejectionReason" TEXT,
  ADD COLUMN "expiresAt" TIMESTAMP(3),
  ADD COLUMN "savedAt" TIMESTAMP(3),
  ADD COLUMN "leagueId" TEXT,
  ADD COLUMN "primaryColor" TEXT,
  ADD COLUMN "secondaryColor" TEXT,
  ADD COLUMN "crestUrl" TEXT,
  ADD COLUMN "maxMembers" INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN "homeStationId" TEXT;

CREATE INDEX "teams_tenantId_kind_idx" ON "teams"("tenantId", "kind");
CREATE INDEX "teams_tenantId_approvalStatus_idx" ON "teams"("tenantId", "approvalStatus");
CREATE INDEX "teams_tenantId_leagueId_idx" ON "teams"("tenantId", "leagueId");

-- Leagues ------------------------------------------------------------------
CREATE TABLE "leagues" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
  "name" TEXT NOT NULL,
  "season" TEXT,
  "matchDays" INTEGER[] DEFAULT ARRAY[1,3,5,6,7]::INTEGER[],
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL,
  "pointsWin" INTEGER NOT NULL DEFAULT 3,
  "pointsDraw" INTEGER NOT NULL DEFAULT 1,
  "pointsLoss" INTEGER NOT NULL DEFAULT 0,
  "tieBreakers" TEXT[] DEFAULT ARRAY['GD','GF','H2H','NAME']::TEXT[],
  "status" TEXT NOT NULL DEFAULT 'draft',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "leagues_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "leagues_tenantId_name_key" ON "leagues"("tenantId", "name");
CREATE INDEX "leagues_tenantId_status_idx" ON "leagues"("tenantId", "status");
ALTER TABLE "leagues" ADD CONSTRAINT "leagues_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "teams" ADD CONSTRAINT "teams_leagueId_fkey"
  FOREIGN KEY ("leagueId") REFERENCES "leagues"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Fixtures -----------------------------------------------------------------
CREATE TABLE "fixtures" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
  "leagueId" TEXT NOT NULL,
  "homeTeamId" TEXT NOT NULL,
  "awayTeamId" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'scheduled',
  "homeScore" INTEGER,
  "awayScore" INTEGER,
  "playedAt" TIMESTAMP(3),
  "recordedBy" TEXT,
  "idempotencyKey" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "fixtures_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "fixtures_leagueId_homeTeamId_awayTeamId_scheduledAt_key"
  ON "fixtures"("leagueId", "homeTeamId", "awayTeamId", "scheduledAt");
CREATE UNIQUE INDEX "fixtures_idempotencyKey_key" ON "fixtures"("idempotencyKey");
CREATE INDEX "fixtures_tenantId_leagueId_status_idx" ON "fixtures"("tenantId", "leagueId", "status");
CREATE INDEX "fixtures_tenantId_scheduledAt_idx" ON "fixtures"("tenantId", "scheduledAt");
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_leagueId_fkey"
  FOREIGN KEY ("leagueId") REFERENCES "leagues"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_homeTeamId_fkey"
  FOREIGN KEY ("homeTeamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_awayTeamId_fkey"
  FOREIGN KEY ("awayTeamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Team approval audit ------------------------------------------------------
CREATE TABLE "team_approval_logs" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
  "teamId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "actorRole" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "team_approval_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "team_approval_logs_tenantId_teamId_createdAt_idx"
  ON "team_approval_logs"("tenantId", "teamId", "createdAt");
ALTER TABLE "team_approval_logs" ADD CONSTRAINT "team_approval_logs_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "team_approval_logs" ADD CONSTRAINT "team_approval_logs_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tournament bracket (normalized) ------------------------------------------
CREATE TABLE "tournament_bracket_matches" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
  "tournamentId" TEXT NOT NULL,
  "roundIndex" INTEGER NOT NULL,
  "slotIndex" INTEGER NOT NULL,
  "roundLabel" TEXT,
  "roomLabel" TEXT,
  "entrant1Type" TEXT,
  "entrant1Id" TEXT,
  "entrant2Type" TEXT,
  "entrant2Id" TEXT,
  "predictedWinnerId" TEXT,
  "winnerId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "scheduledAt" TIMESTAMP(3),
  "playedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tournament_bracket_matches_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "tournament_bracket_matches_tournamentId_roundIndex_slotIndex_key"
  ON "tournament_bracket_matches"("tournamentId", "roundIndex", "slotIndex");
CREATE INDEX "tournament_bracket_matches_tenantId_tournamentId_roundIndex_idx"
  ON "tournament_bracket_matches"("tenantId", "tournamentId", "roundIndex");
CREATE INDEX "tournament_bracket_matches_tenantId_status_idx"
  ON "tournament_bracket_matches"("tenantId", "status");
ALTER TABLE "tournament_bracket_matches" ADD CONSTRAINT "tournament_bracket_matches_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "tournament_bracket_matches" ADD CONSTRAINT "tournament_bracket_matches_tournamentId_fkey"
  FOREIGN KEY ("tournamentId") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
