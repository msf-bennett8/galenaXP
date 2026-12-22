/*
  Warnings:

  - The `roleScope` column on the `ideas` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "IdeaRoleScope" AS ENUM ('superadmin-private', 'superadmin-public', 'admin-private', 'admin-public');

-- AlterTable
ALTER TABLE "ideas" DROP COLUMN "roleScope",
ADD COLUMN     "roleScope" "IdeaRoleScope" NOT NULL DEFAULT 'admin-private';

-- CreateIndex
CREATE INDEX "ideas_tenantId_roleScope_idx" ON "ideas"("tenantId", "roleScope");
