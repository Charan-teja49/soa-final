CREATE TABLE payment_orders(
 id UUID PRIMARY KEY,booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id),user_id UUID NOT NULL,
 provider_order_id TEXT UNIQUE,provider_payment_id TEXT UNIQUE,amount BIGINT NOT NULL CHECK(amount>0),currency TEXT NOT NULL DEFAULT 'INR' CHECK(currency='INR'),
 status TEXT NOT NULL DEFAULT 'CREATING' CHECK(status IN('CREATING','CREATED','CAPTURED','REFUND_REQUIRED','REFUND_PROCESSING','REFUND_PENDING','REFUNDED','REVIEW')),
 refund_id TEXT UNIQUE,last_error TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE payment_events(id TEXT PRIMARY KEY,event_type TEXT NOT NULL,processed_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX payment_reconciliation_idx ON payment_orders(updated_at) WHERE status IN('CREATED','REFUND_REQUIRED','REFUND_PROCESSING','REFUND_PENDING');
CREATE INDEX inventory_event_revision_idx ON inventory_events(event_id,id DESC);
