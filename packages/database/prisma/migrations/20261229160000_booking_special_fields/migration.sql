-- Additive only: Booking special-booking fields + index (expand/contract safe)
ALTER TABLE "bookings" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'standard',
ADD COLUMN     "specialNote" TEXT,
ADD COLUMN     "specialStatus" TEXT NOT NULL DEFAULT 'none';

CREATE INDEX "bookings_tenantId_kind_specialStatus_idx" ON "bookings"("tenantId", "kind", "specialStatus");
