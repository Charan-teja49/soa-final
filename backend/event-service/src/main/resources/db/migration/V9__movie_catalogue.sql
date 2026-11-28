ALTER TABLE events ADD COLUMN language TEXT;
ALTER TABLE events ADD COLUMN movie_format TEXT;
ALTER TABLE events ADD COLUMN popularity INTEGER;
ALTER TABLE events ADD COLUMN show_label TEXT;

UPDATE events SET show_label = CASE id
 WHEN 'demo-cinema-first' THEN 'First show'
 WHEN 'demo-cinema-second' THEN 'Second show'
 WHEN 'demo-cinema-premiere' THEN 'Premiere' END,
 language = 'English', movie_format = '2D'
WHERE id IN ('demo-cinema-first', 'demo-cinema-second', 'demo-cinema-premiere');

INSERT INTO events(id,title,category,city,venue_id,start_time,end_time,sales_start_at,sales_end_at,price,description,image,status,is_sample,admission_mode,language,movie_format,popularity,show_label)
SELECT film.id || '-' || show.id, film.title, 'Movies', show.city, show.venue_id,
 show.start_time + film.day_offset * interval '1 day', show.end_time + film.day_offset * interval '1 day',
 show.sales_start_at, show.sales_end_at + film.day_offset * interval '1 day', show.price,
 'A fictional movie screening for the StageFront demo.', film.image, 'ON_SALE', true, 'RESERVED_SEATING',
 film.language, film.format, film.popularity, show.show_label
FROM (VALUES
 ('ocean-dreams','Ocean Dreams','English','3D',98,0,'/events/movie-ocean-dreams.jpg'),
 ('monsoon-letters','Monsoon Letters','Hindi','2D',82,1,'/events/movie-monsoon-letters.jpg'),
 ('skyward','Skyward','Telugu','3D',93,2,'/events/movie-skyward.jpg'),
 ('golden-hour','The Golden Hour','Tamil','2D',76,3,'/events/movie-golden-hour.jpg')
) AS film(id,title,language,format,popularity,day_offset,image)
CROSS JOIN events show
WHERE show.id IN ('demo-cinema-first', 'demo-cinema-second', 'demo-cinema-premiere');
