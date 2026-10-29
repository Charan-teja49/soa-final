CREATE TABLE bookings(id UUID PRIMARY KEY,user_id UUID NOT NULL,event_id TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('HELD','CONFIRMED','CANCELLED','EXPIRED')),expires_at TIMESTAMPTZ NOT NULL,subtotal INT NOT NULL,fee INT NOT NULL,tax INT NOT NULL,total INT NOT NULL,confirm_key TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE inventory(event_id TEXT NOT NULL,seat_id TEXT NOT NULL,price INT NOT NULL CHECK(price>=0),state TEXT NOT NULL CHECK(state IN('AVAILABLE','HELD','SOLD')),hold_id UUID REFERENCES bookings(id),version BIGINT NOT NULL DEFAULT 0,PRIMARY KEY(event_id,seat_id));
CREATE TABLE booking_seats(booking_id UUID NOT NULL REFERENCES bookings(id),event_id TEXT NOT NULL,seat_id TEXT NOT NULL,price INT NOT NULL,PRIMARY KEY(booking_id,seat_id));
CREATE TABLE tickets(id UUID PRIMARY KEY,booking_id UUID NOT NULL REFERENCES bookings(id),event_id TEXT NOT NULL,seat_id TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('ISSUED','CANCELLED')),UNIQUE(booking_id,seat_id));
CREATE UNIQUE INDEX one_issued_ticket_per_event_seat ON tickets(event_id,seat_id) WHERE status='ISSUED';
CREATE UNIQUE INDEX idempotent_confirmation ON bookings(user_id,confirm_key) WHERE confirm_key IS NOT NULL;
CREATE INDEX expiry_idx ON bookings(expires_at) WHERE status='HELD';
CREATE INDEX history_idx ON bookings(user_id,created_at DESC);
CREATE TABLE inventory_events(id BIGSERIAL PRIMARY KEY,event_id TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now());
