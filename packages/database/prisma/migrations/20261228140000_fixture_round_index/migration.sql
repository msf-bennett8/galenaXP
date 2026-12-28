ALTER TABLE "fixtures" ADD COLUMN "roundIndex" INTEGER;
CREATE INDEX "fixtures_tenantId_leagueId_roundIndex_idx" ON "fixtures"("tenantId", "leagueId", "roundIndex");
