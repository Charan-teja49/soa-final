CREATE TABLE project_feedback (
    user_id UUID PRIMARY KEY,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL CHECK (length(trim(comment)) BETWEEN 1 AND 2000)
);

WITH programme(category, titles, price) AS (VALUES
 ('Movies', ARRAY['Paper Moon - The Film','River of Stars'], 180),
 ('Music', ARRAY['Riverlight Acoustic','The Brass Quartet'], 699),
 ('Comedy', ARRAY['Laugh Lounge','Open Mic Sunday'], 399),
 ('Sports', ARRAY['City Badminton Cup','Basketball Invitational'], 499),
 ('Theatre', ARRAY['Letters from Home','The Last Train'], 599),
 ('Festivals', ARRAY['Lantern Festival','Harvest Weekend'], 799),
 ('Workshops', ARRAY['Printmaking Studio','Clay and Colour'], 899)
)
INSERT INTO events(id,title,category,city,venue_id,start_time,end_time,sales_start_at,sales_end_at,price,description,image,status,is_sample,admission_mode)
SELECT 'programme-' || lower(category) || '-' || n, titles[n], category, v.city,v.id,
 current_timestamp + n * interval '7 days',current_timestamp + n * interval '7 days' + interval '2 hours',
 current_timestamp,current_timestamp + n * interval '7 days',price,'A fictional StageFront sample performance.',
 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200','ON_SALE',true,
 CASE WHEN category='Movies' THEN 'RESERVED_SEATING' ELSE 'ZONE_PASSES' END
FROM programme CROSS JOIN generate_series(1,2) n JOIN venues v ON v.id=CASE n WHEN 1 THEN 'arts-gnt' ELSE 'river-vja' END;

INSERT INTO event_zones(id,event_id,name,price,capacity,admission_type)
SELECT id || '-general',id,'General admission',price,96,'FIRST_COME_SEATED'
FROM events WHERE id LIKE 'programme-%' AND admission_mode='ZONE_PASSES';
