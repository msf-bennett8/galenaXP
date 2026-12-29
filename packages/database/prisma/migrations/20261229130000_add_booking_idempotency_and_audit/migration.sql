-- Booking idempotency key (prevents duplicate creates on retry)
ALTER TABLE "bookings" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "bookings_idempotencyKey_key" ON "bookings"("idempotencyKey");

-- Booking audit log (every state transition is auditable)
CREATE TABLE "booking_audit_logs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
    "bookingId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "actorId" TEXT,
    "actorRole" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "booking_audit_logs_tenantId_bookingId_createdAt_idx"
    ON "booking_audit_logs"("tenantId", "bookingId", "createdAt");
CREATE INDEX "booking_audit_logs_tenantId_action_idx"
    ON "booking_audit_logs"("tenantId", "action");

ALTER TABLE "booking_audit_logs"
    ADD CONSTRAINT "booking_audit_logs_tenantId_fkey"
    FOREIGN KEY ("tenantId") REFERENCES "tenants"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "booking_audit_logs"
    ADD CONSTRAINT "booking_audit_logs_bookingId_fkey"
    FOREIGN KEY ("bookingId") REFERENCES "bookings"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
