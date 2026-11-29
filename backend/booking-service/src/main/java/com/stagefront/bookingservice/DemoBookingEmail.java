package com.stagefront.bookingservice;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record DemoBookingEmail(
    @NotBlank @Email @Size(max = 254) String recipientEmail,
    @NotBlank @Size(max = 80) @Pattern(regexp = "[^\\r\\n]{1,80}") String recipientName,
    @NotBlank @Size(max = 160) @Pattern(regexp = "[^\\r\\n]{1,160}") String eventTitle,
    @NotBlank @Size(max = 80) @Pattern(regexp = "[^\\r\\n]{1,80}") String eventDateTime,
    @NotBlank @Size(max = 32) @Pattern(regexp = "SF-[A-Z0-9]+-[A-Z0-9]{4}") String bookingReference,
    @Min(1) @Max(6) int ticketCount,
    @Min(0) @Max(10000000) int demoTotal
) {}
