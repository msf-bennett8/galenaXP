-- CreateEnum (idempotent — safe to re-run if a prior attempt created it)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'Role') THEN
        CREATE TYPE "Role" AS ENUM ('player', 'attendant', 'admin', 'superadmin');
    END IF;
END$$;

-- CreateTable (idempotent)
CREATE TABLE IF NOT EXISTS "staff_users" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL DEFAULT 'galena-xp-pilot',
    "attendantId" TEXT,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "displayName" TEXT,
    "pinHash" TEXT,
    "passwordHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "staff_users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (idempotent)
CREATE INDEX IF NOT EXISTS "staff_users_tenantId_role_idx" ON "staff_users"("tenantId", "role");
CREATE UNIQUE INDEX IF NOT EXISTS "staff_users_tenantId_email_key" ON "staff_users"("tenantId", "email");
CREATE UNIQUE INDEX IF NOT EXISTS "staff_users_tenantId_attendantId_key" ON "staff_users"("tenantId", "attendantId");

-- AddForeignKey (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'staff_users_tenantId_fkey'
    ) THEN
        ALTER TABLE "staff_users"
          ADD CONSTRAINT "staff_users_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "tenants"("id")
          ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END$$;
