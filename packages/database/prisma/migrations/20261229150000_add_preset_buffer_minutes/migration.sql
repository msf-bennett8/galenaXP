-- Slot buffer (e.g. 2 minutes for setup/reconciliation between sessions).
ALTER TABLE "pricing_presets" ADD COLUMN "bufferMinutes" INTEGER NOT NULL DEFAULT 2;
