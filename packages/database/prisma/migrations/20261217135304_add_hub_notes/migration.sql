-- CreateEnum
CREATE TYPE "HubNoteScope" AS ENUM ('PERSONAL', 'TEAM', 'PUBLIC');

-- CreateTable
CREATE TABLE "hub_notes" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
    "scope" "HubNoteScope" NOT NULL DEFAULT 'PERSONAL',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "slug" TEXT,
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hub_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hub_notes_tenantId_scope_idx" ON "hub_notes"("tenantId", "scope");

-- CreateIndex
CREATE INDEX "hub_notes_tenantId_authorId_idx" ON "hub_notes"("tenantId", "authorId");

-- CreateIndex
CREATE INDEX "hub_notes_tenantId_updatedAt_idx" ON "hub_notes"("tenantId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "hub_notes_tenantId_slug_key" ON "hub_notes"("tenantId", "slug");

-- AddForeignKey
ALTER TABLE "hub_notes" ADD CONSTRAINT "hub_notes_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
