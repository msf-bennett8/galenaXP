-- AlterTable
ALTER TABLE "issues" ADD COLUMN     "publicVisible" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "issues_tenantId_publicVisible_status_idx" ON "issues"("tenantId", "publicVisible", "status");
