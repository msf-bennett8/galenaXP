-- Phase: unique tournament name per tenant.
-- Expand-only: rename any pre-existing duplicates first, then add the unique index.
-- Keeping the most recently active row under the original name; older duplicates
-- get a numeric suffix so the existing data stays intact and discoverable.

DO $$
DECLARE
  r RECORD;
  n INT;
  new_name TEXT;
BEGIN
  FOR r IN
    SELECT "tenantId", name, COUNT(*) AS cnt
    FROM "tournaments"
    GROUP BY "tenantId", name
    HAVING COUNT(*) > 1
  LOOP
    n := 0;
    -- Keep the most recently active row unchanged; rename the rest.
    FOR new_name IN
      SELECT id FROM "tournaments"
      WHERE "tenantId" = r."tenantId" AND name = r.name
      ORDER BY "lastActivityAt" DESC, "createdAt" DESC
      OFFSET 1
    LOOP
      n := n + 1;
      UPDATE "tournaments"
      SET name = r.name || ' (' || n || ')'
      WHERE "tenantId" = r."tenantId" AND id = new_name;
    END LOOP;
  END LOOP;
END $$;

CREATE UNIQUE INDEX "tournaments_tenantId_name_key" ON "tournaments"("tenantId", "name");
