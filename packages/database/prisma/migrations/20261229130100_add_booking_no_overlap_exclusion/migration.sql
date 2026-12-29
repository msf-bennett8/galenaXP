-- DB-level double-booking guard: no two active bookings may overlap on the same station.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "bookings"
    ADD CONSTRAINT "bookings_no_overlap"
    EXCLUDE USING gist (
        "stationId" WITH =,
        tsrange("scheduledStart", "scheduledEnd", '[)') WITH &&
    )
    WHERE (status IN ('pending', 'confirmed', 'checked-in'));
