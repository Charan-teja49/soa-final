WITH programme(category, titles, artwork, price) AS (VALUES
 ('Movies', ARRAY['The Last Horizon','The Lantern Sea','Beyond the Clouds'], ARRAY['programme-movies-1','programme-movies-2','movie-skyward'], 180),
 ('Music', ARRAY['Rooftop Rhythms','The Midnight Set','Acoustic Under Stars'], ARRAY['programme-music-1','programme-music-2','midnight-echoes'], 699),
 ('Comedy', ARRAY['The Punchline Club','Laugh Out Loud','Comedy After Dark'], ARRAY['programme-comedy-1','programme-comedy-2','weekend-roast'], 399),
 ('Sports', ARRAY['City Basketball Challenge','Badminton Open','The Community Run'], ARRAY['programme-sports-1','programme-sports-2','court-side'], 499),
 ('Theatre', ARRAY['The Open Door','Letters from Home','A Midsummer Story'], ARRAY['programme-theatre-1','programme-theatre-2','paper-moon'], 599),
 ('Festivals', ARRAY['Garden Arts Festival','City Lights Festival','The Makers Fair'], ARRAY['programme-festivals-1','programme-festivals-2','winter-stories'], 799),
 ('Workshops', ARRAY['Creative Clay Studio','Printmaking Together','Photography Walk'], ARRAY['programme-workshops-1','programme-workshops-2','frame-by-frame'], 899)
)
INSERT INTO events(id,title,category,city,venue_id,start_time,end_time,sales_start_at,sales_end_at,price,description,image,status,is_sample,admission_mode,language,movie_format)
SELECT 'hyderabad-programme-' || lower(category) || '-' || n, titles[n], category, 'Hyderabad','arena-hyd',
 current_timestamp + (n + 1) * interval '7 days', current_timestamp + (n + 1) * interval '7 days' + interval '3 hours',
 current_timestamp - interval '1 minute', current_timestamp + (n + 1) * interval '7 days' - interval '1 minute',
 price, 'A fictional StageFront sample experience in Hyderabad.', '/events/' || artwork[n] || '.jpg', 'ON_SALE', true,
 CASE WHEN category='Movies' THEN 'RESERVED_SEATING' ELSE 'ZONE_PASSES' END, 'English, Telugu',
 CASE WHEN category='Movies' THEN '2D' ELSE NULL END
FROM programme CROSS JOIN generate_series(1,3) n;

INSERT INTO event_zones(id,event_id,name,price,capacity,admission_type)
SELECT id || '-general',id,'General admission',price,96,'FIRST_COME_SEATED'
FROM events WHERE id LIKE 'hyderabad-programme-%' AND admission_mode='ZONE_PASSES';
