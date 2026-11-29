package com.stagefront.bookingservice;

import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnProperty(prefix = "stagefront.email", name = {"enabled", "demo-enabled"}, havingValue = "true")
public class DemoBookingEmailController {
    private final BookingEmailOutbox emails;

    public DemoBookingEmailController(BookingEmailOutbox emails) {
        this.emails = emails;
    }

    @PostMapping("/api/demo/booking-confirmations")
    public Map<String, Boolean> send(@Valid @RequestBody DemoBookingEmail confirmation) {
        emails.sendDemoConfirmation(confirmation);
        return Map.of("sent", true);
    }
}
