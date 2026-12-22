-- CreateEnum
CREATE TYPE "IdeaStatus" AS ENUM ('OPEN', 'PLANNED', 'DONE', 'REJECTED');

-- CreateTable
CREATE TABLE "ideas" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "IdeaStatus" NOT NULL DEFAULT 'OPEN',
    "roleScope" TEXT NOT NULL DEFAULT 'admin-private',
    "authorId" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ideas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ideas_tenantId_status_createdAt_idx" ON "ideas"("tenantId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ideas_tenantId_roleScope_idx" ON "ideas"("tenantId", "roleScope");

-- AddForeignKey
ALTER TABLE "contact_messages" ADD CONSTRAINT "contact_messages_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ideas" ADD CONSTRAINT "ideas_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
