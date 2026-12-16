/*
  Warnings:

  - A unique constraint covering the columns `[tenantId,username]` on the table `staff_users` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "staff_users" ADD COLUMN     "username" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "staff_users_tenantId_username_key" ON "staff_users"("tenantId", "username");
