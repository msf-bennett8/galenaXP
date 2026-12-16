ALTER TABLE "staff_users" ADD COLUMN "pinFailedAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "staff_users" ADD COLUMN "pinLockedUntil" TIMESTAMP(3);
