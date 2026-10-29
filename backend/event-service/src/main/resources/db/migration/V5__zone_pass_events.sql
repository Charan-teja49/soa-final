ALTER TABLE events ADD COLUMN admission_mode TEXT NOT NULL DEFAULT 'RESERVED_SEATING'
  CHECK (admission_mode IN ('RESERVED_SEATING','ZONE_PASSES'));

CREATE TABLE event_zones (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  price INT NOT NULL CHECK (price BETWEEN 1 AND 1000000),
  capacity INT NOT NULL CHECK (capacity BETWEEN 1 AND 50000),
  admission_type TEXT NOT NULL CHECK (admission_type IN ('FIRST_COME_SEATED','STANDING')),
  sort_order INT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX event_zone_names_unique ON event_zones(event_id, lower(name));
CREATE INDEX event_zones_event_order_idx ON event_zones(event_id, sort_order, id);

-- A separate fictional showcase; existing events and numbered-seat bookings are unchanged.
INSERT INTO events(id,title,category,city,venue_id,start_time,end_time,sales_start_at,sales_end_at,price,description,image,status,is_sample,admission_mode)
VALUES('riverfront-passes','Riverfront Sounds: Gold & Silver','Music','Vijayawada','river-vja',
 '2026-12-19 18:00+05:30','2026-12-19 22:00+05:30','2026-10-01 00:00+05:30','2026-12-19 17:00+05:30',999,
 'Fictional Vijayawada zone-pass showcase. Gold offers first-come seating; Silver is standing admission. Passes do not assign seat numbers. Verify the illustrative venue before creating a real event.',
 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1200','ON_SALE',TRUE,'ZONE_PASSES');
INSERT INTO event_zones(id,event_id,name,price,capacity,admission_type,sort_order) VALUES
 ('riverfront-gold','riverfront-passes','Gold',1499,40,'FIRST_COME_SEATED',0),
 ('riverfront-silver','riverfront-passes','Silver',999,56,'STANDING',1);
