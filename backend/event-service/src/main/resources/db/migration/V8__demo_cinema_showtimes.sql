-- Fictional screenings use separate venues so each screen has its own seat plan.
INSERT INTO venues(id, name, city, address, capacity) VALUES
 ('demo-screen-1', 'StageFront Demo Cinemas', 'Vijayawada', 'MG Road, Vijayawada (illustrative cinema)', 48),
 ('demo-screen-2', 'StageFront Demo Cinemas', 'Vijayawada', 'MG Road, Vijayawada (illustrative cinema)', 120),
 ('demo-screen-3', 'StageFront Demo Cinemas', 'Vijayawada', 'MG Road, Vijayawada (illustrative cinema)', 192);

INSERT INTO seat_definitions(venue_id, seat_id, section, row_label, number, seat_type)
SELECT v.id, chr(65+r)||n::text,
  CASE WHEN r < 2 THEN 'STANDARD' WHEN r < 6 THEN 'PREMIUM' ELSE 'VIP' END,
  chr(65+r), n,
  CASE WHEN r = (v.capacity / 12) - 1 AND n IN (1,2) THEN 'ACCESSIBLE' ELSE 'STANDARD' END
FROM venues v CROSS JOIN generate_series(0,15) r CROSS JOIN generate_series(1,12) n
WHERE v.id IN ('demo-screen-1', 'demo-screen-2', 'demo-screen-3') AND r < v.capacity / 12;

INSERT INTO events(id,title,category,city,venue_id,start_time,end_time,sales_start_at,sales_end_at,price,description,image,status,is_sample,admission_mode)
SELECT show.id, 'Paper Moon - The Film', 'Movies', 'Vijayawada', show.venue_id,
  show.starts, show.starts + interval '2 hours', current_timestamp, show.starts,
  180, 'A fictional screening for exploring cinema bookings.', '/events/movie-paper-moon.jpg',
  'ON_SALE', true, 'RESERVED_SEATING'
FROM (VALUES
 ('demo-cinema-first', 'demo-screen-1', current_timestamp + interval '7 days'),
 ('demo-cinema-second', 'demo-screen-2', current_timestamp + interval '7 days 4 hours'),
 ('demo-cinema-premiere', 'demo-screen-3', current_timestamp + interval '7 days 7 hours')
) AS show(id,venue_id,starts);

INSERT INTO events(id,title,category,city,venue_id,start_time,end_time,sales_start_at,sales_end_at,price,description,image,status,is_sample,admission_mode)
SELECT 'finished-demo-' || e.id, 'Past showcase: ' || e.title, e.category, e.city, e.venue_id,
  current_timestamp - interval '30 days', current_timestamp - interval '30 days' + interval '2 hours',
  current_timestamp - interval '60 days', current_timestamp - interval '30 days', e.price,
  'A fictional finished showcase.', e.image, 'ON_SALE', true, e.admission_mode
FROM events e WHERE e.id IN ('afterglow','laugh-lines');
