-- Per-tenant booking approval policy (default true = instant-confirm).
ALTER TABLE "tenants" ADD COLUMN "autoConfirmBookings" BOOLEAN NOT NULL DEFAULT true;
