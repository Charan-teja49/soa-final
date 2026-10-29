ALTER TABLE bookings ADD COLUMN admission_mode TEXT NOT NULL DEFAULT 'RESERVED_SEATING'
 CHECK (admission_mode IN ('RESERVED_SEATING','ZONE_PASSES'));
ALTER TABLE inventory ADD COLUMN zone_id TEXT, ADD COLUMN zone_name TEXT, ADD COLUMN admission_type TEXT;
ALTER TABLE inventory ADD CONSTRAINT inventory_zone_metadata_complete CHECK (
 (zone_id IS NULL AND zone_name IS NULL AND admission_type IS NULL) OR
 (zone_id IS NOT NULL AND zone_name IS NOT NULL AND admission_type IS NOT NULL AND admission_type IN ('FIRST_COME_SEATED','STANDING')));
ALTER TABLE booking_seats ADD COLUMN zone_id TEXT, ADD COLUMN zone_name TEXT, ADD COLUMN admission_type TEXT;
ALTER TABLE booking_seats ADD CONSTRAINT booking_zone_metadata_complete CHECK (
 (zone_id IS NULL AND zone_name IS NULL AND admission_type IS NULL) OR
 (zone_id IS NOT NULL AND zone_name IS NOT NULL AND admission_type IS NOT NULL AND admission_type IN ('FIRST_COME_SEATED','STANDING')));
CREATE INDEX inventory_zone_allocation_idx ON inventory(event_id,zone_id,state,seat_id);
CREATE INDEX booking_seats_zone_summary_idx ON booking_seats(booking_id,zone_id);
