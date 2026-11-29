ALTER TABLE bookings ADD COLUMN customer_email TEXT;

CREATE TABLE booking_email_outbox (
    booking_id UUID PRIMARY KEY REFERENCES bookings(id),
    recipient_email TEXT NOT NULL,
    event_id TEXT NOT NULL,
    event_title TEXT NOT NULL,
    event_start TIMESTAMPTZ NOT NULL,
    booking_total INT NOT NULL,
    ticket_count INT NOT NULL CHECK (ticket_count > 0),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SENDING','SENT','FAILED')),
    attempt_count INT NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX booking_email_pending_idx ON booking_email_outbox(updated_at)
    WHERE status IN ('PENDING','FAILED');

CREATE TABLE event_reviews (
    event_id TEXT NOT NULL,
    user_id UUID NOT NULL,
    booking_id UUID NOT NULL REFERENCES bookings(id),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL CHECK (length(trim(comment)) BETWEEN 1 AND 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (event_id, user_id)
);

CREATE INDEX event_reviews_event_idx ON event_reviews(event_id, updated_at DESC);
