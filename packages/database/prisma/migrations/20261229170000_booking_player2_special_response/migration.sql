-- Additive only: second player on a booking + operator special-booking reply.
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "player2Id" TEXT;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "specialResponse" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_player2Id_fkey'
  ) THEN
    ALTER TABLE "bookings"
      ADD CONSTRAINT "bookings_player2Id_fkey"
      FOREIGN KEY ("player2Id") REFERENCES "players"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "bookings_tenantId_player2Id_idx"
  ON "bookings"("tenantId", "player2Id");
