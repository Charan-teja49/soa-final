package com.stagefront.bookingservice;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BookingEmailOutboxTest {
    private final DemoBookingEmail confirmation = new DemoBookingEmail(
        "guest@example.test", "Guest", "Sample Event", "2026-12-01 7:00 PM",
        "SF-AB1234-CDEF", 2, 1234);

    @Test
    void sendsClearlyLabeledDemoConfirmation() {
        var mail = mock(JavaMailSender.class);
        var outbox = new BookingEmailOutbox(mock(JdbcTemplate.class), mail, true, true, "bookings@example.test");

        outbox.sendDemoConfirmation(confirmation);

        var message = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(message.capture());
        assertArrayEquals(new String[]{"guest@example.test"}, message.getValue().getTo());
        assertTrue(message.getValue().getSubject().contains("no charge"));
        assertTrue(message.getValue().getText().contains("No money was charged"));
        assertTrue(message.getValue().getText().contains("Demo total (not charged): INR 1234"));
    }

    @Test
    void refusesDemoEmailUnlessBothMailFlagsAreEnabled() {
        var mail = mock(JavaMailSender.class);
        var outbox = new BookingEmailOutbox(mock(JdbcTemplate.class), mail, true, false, "bookings@example.test");

        assertThrows(ResponseStatusException.class, () -> outbox.sendDemoConfirmation(confirmation));
        verifyNoInteractions(mail);
    }
}
