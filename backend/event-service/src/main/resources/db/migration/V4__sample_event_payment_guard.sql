ALTER TABLE events ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE events SET is_sample=TRUE WHERE id IN('afterglow','laugh-lines','midnight-echoes','after-hours','court-side','krishna-sessions','guntur-arts');
