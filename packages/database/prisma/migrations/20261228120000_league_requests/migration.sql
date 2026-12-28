CREATE TABLE "league_requests" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
  "requesterId" TEXT NOT NULL,
  "requesterRole" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "season" TEXT,
  "matchDays" INTEGER[] NOT NULL DEFAULT ARRAY[1,3,5,6,7],
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL,
  "pointsWin" INTEGER NOT NULL DEFAULT 3,
  "pointsDraw" INTEGER NOT NULL DEFAULT 1,
  "pointsLoss" INTEGER NOT NULL DEFAULT 0,
  "tieBreakers" TEXT[] NOT NULL DEFAULT ARRAY['GD','GF','H2H','NAME'],
  "notes" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "decidedAt" TIMESTAMP(3),
  "decidedBy" TEXT,
  "rejectionReason" TEXT,
  "leagueId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "league_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "league_requests_tenantId_status_createdAt_idx" ON "league_requests"("tenantId", "status", "createdAt");
CREATE INDEX "league_requests_tenantId_requesterId_idx" ON "league_requests"("tenantId", "requesterId");
