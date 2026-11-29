package com.stagefront.bookingservice;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BookingEmailOutbox {
    private static final Logger logger = LoggerFactory.getLogger(BookingEmailOutbox.class);
    private final JdbcTemplate db;
    private final JavaMailSender mail;
    private final boolean enabled;
    private final boolean demoEnabled;
    private final String from;

    public BookingEmailOutbox(JdbcTemplate db, JavaMailSender mail,
            @Value("${stagefront.email.enabled:false}") boolean enabled,
            @Value("${stagefront.email.demo-enabled:false}") boolean demoEnabled,
            @Value("${stagefront.email.from:bookings@stagefront.local}") String from) {
        this.db = db;
        this.mail = mail;
        this.enabled = enabled;
        this.demoEnabled = demoEnabled;
        this.from = from;
    }

    public void sendDemoConfirmation(DemoBookingEmail confirmation) {
        if (!enabled || !demoEnabled) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Demo confirmation emails are not enabled.");
        }

        var email = new SimpleMailMessage();
        email.setFrom(from);
        email.setTo(confirmation.recipientEmail());
        email.setSubject("Your StageFront demo booking is confirmed (no charge)");
        email.setText("""
            Hello %s,

            Your StageFront demo booking is confirmed.

            Event: %s
            Date and time: %s
            Booking reference: %s
            Tickets: %s
            Demo total (not charged): INR %s

            This was a simulated demo payment. No money was charged, and this demo ticket is not valid for admission.
            """.formatted(singleLine(confirmation.recipientName()),
                singleLine(confirmation.eventTitle()), singleLine(confirmation.eventDateTime()),
                confirmation.bookingReference(), confirmation.ticketCount(), confirmation.demoTotal()));
        try {
            mail.send(email);
        } catch (MailException failure) {
            logger.error("Demo booking confirmation email {} failed ({})",
                confirmation.bookingReference(), failure.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "The demo booking is confirmed, but its email could not be sent. Please retry.");
        }
    }

    private String singleLine(String value) {
        return value.replaceAll("[\\r\\n\\t]+", " ").trim();
    }

    @Scheduled(fixedDelay = 30000)
    public void deliverPending() {
        if (!enabled) return;
        var messages = db.queryForList("""
            UPDATE booking_email_outbox SET status='SENDING', attempt_count=attempt_count+1, updated_at=now()
            WHERE booking_id IN (
                SELECT booking_id FROM booking_email_outbox
                WHERE status IN ('PENDING','FAILED')
                   OR (status='SENDING' AND updated_at<now()-interval '2 minutes')
                ORDER BY created_at LIMIT 20 FOR UPDATE SKIP LOCKED
            )
            RETURNING booking_id,recipient_email,event_title,event_start,booking_total,ticket_count
            """);
        for (var message : messages) {
            var bookingId = message.get("booking_id");
            try {
                var email = new SimpleMailMessage();
                email.setFrom(from);
                email.setTo(message.get("recipient_email").toString());
                email.setSubject("Your StageFront booking is confirmed");
                email.setText("""
                    Your booking is confirmed.

                    Event: %s
                    Date and time: %s
                    Booking reference: %s
                    Tickets: %s
                    Total paid: INR %s

                    Keep your booking reference handy when you arrive.
                    """.formatted(message.get("event_title"), message.get("event_start"),
                        bookingId, message.get("ticket_count"), message.get("booking_total")));
                mail.send(email);
                db.update("UPDATE booking_email_outbox SET status='SENT',last_error=NULL,updated_at=now() WHERE booking_id=?", bookingId);
            } catch (MailException failure) {
                logger.error("Booking confirmation email for {} failed; delivery will be retried ({})",
                    bookingId, failure.getClass().getSimpleName());
                db.update("UPDATE booking_email_outbox SET status='FAILED',last_error=?,updated_at=now() WHERE booking_id=?",
                    failure.getClass().getSimpleName(), bookingId);
            }
        }
    }
}
