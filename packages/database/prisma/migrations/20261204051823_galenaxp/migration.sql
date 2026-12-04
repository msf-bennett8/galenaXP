/*
  Warnings:

  - A unique constraint covering the columns `[idempotencyKey]` on the table `sessions` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[idempotencyKey]` on the table `shift_reports` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "idempotencyKey" TEXT;

-- AlterTable
ALTER TABLE "shift_reports" ADD COLUMN     "idempotencyKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "sessions_idempotencyKey_key" ON "sessions"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "shift_reports_idempotencyKey_key" ON "shift_reports"("idempotencyKey");
