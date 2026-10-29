-- Correct the original fictional venue capacities to match their numbered seat definitions.
UPDATE venues v SET capacity=(SELECT count(*) FROM seat_definitions s WHERE s.venue_id=v.id)
WHERE v.created_by IS NULL AND EXISTS(SELECT 1 FROM seat_definitions s WHERE s.venue_id=v.id);
