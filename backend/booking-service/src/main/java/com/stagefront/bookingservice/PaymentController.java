package com.stagefront.bookingservice;
import java.util.*;import jakarta.validation.Valid;import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;import org.springframework.security.core.annotation.AuthenticationPrincipal;import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.security.access.prepost.PreAuthorize;import org.springframework.jdbc.core.JdbcTemplate;
@RestController public class PaymentController {
 private final PaymentService payments;private final JdbcTemplate db;public PaymentController(PaymentService payments,JdbcTemplate db){this.payments=payments;this.db=db;}
 public record Order(@NotNull UUID bookingId){} public record Verify(@NotNull UUID bookingId,@NotBlank String orderId,@NotBlank String paymentId,@NotBlank String signature){}
 @GetMapping("/api/payments/config") public Object config(){return payments.config();}
 @GetMapping("/api/payments") public Object history(@AuthenticationPrincipal Jwt jwt){return db.queryForList("SELECT booking_id,provider_order_id,provider_payment_id,amount,currency,status,refund_id,created_at,updated_at FROM payment_orders WHERE user_id=? ORDER BY updated_at DESC LIMIT 500",UUID.fromString(jwt.getSubject()));}
 @PostMapping("/api/payments/orders") public Object create(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Order body){return payments.create(UUID.fromString(jwt.getSubject()),body.bookingId());}
 @PostMapping("/api/payments/verify") public Object verify(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Verify body){return payments.verify(UUID.fromString(jwt.getSubject()),body.bookingId(),body.orderId(),body.paymentId(),body.signature());}
 @GetMapping("/api/payments/bookings/{id}") public Object status(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return payments.status(UUID.fromString(jwt.getSubject()),id);}
 @PostMapping("/api/payments/webhook") public Map<String,Boolean> webhook(@RequestBody byte[] body,@RequestHeader(value="X-Razorpay-Signature",required=false) String signature,@RequestHeader(value="X-Razorpay-Event-Id",required=false) String eventId){payments.webhook(body,signature,eventId);return Map.of("received",true);}
 @GetMapping("/api/admin/payments") @PreAuthorize("hasRole('ADMIN')") public Object monitor(){return db.queryForList("SELECT booking_id,provider_order_id,provider_payment_id,amount,currency,status,refund_id,last_error,created_at,updated_at FROM payment_orders ORDER BY updated_at DESC LIMIT 500");}
}
