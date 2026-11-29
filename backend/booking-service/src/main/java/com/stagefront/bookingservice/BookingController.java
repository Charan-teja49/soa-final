package com.stagefront.bookingservice;

import jakarta.validation.Valid;import jakarta.validation.constraints.*;import java.util.*;import java.util.concurrent.*;import org.springframework.security.access.prepost.PreAuthorize;import org.springframework.security.core.annotation.AuthenticationPrincipal;import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.web.bind.annotation.*;import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
@RestController public class BookingController {
 private final BookingEngine engine;private final PaymentService payments;public BookingController(BookingEngine engine,PaymentService payments){this.engine=engine;this.payments=payments;}
 public record Hold(@NotBlank String eventId,List<String> seatIds,List<BookingEngine.ZoneItem> zoneItems){}
 public record Confirm(@NotBlank String paymentMode){}
 @GetMapping("/api/events/{eventId}/availability") public Map<String,Object> availability(@PathVariable String eventId,@AuthenticationPrincipal Jwt jwt){long revision=engine.revision(eventId);var seats=engine.availability(eventId,jwt==null?null:UUID.fromString(jwt.getSubject()));return Map.of("seats",seats,"zones",engine.zoneAvailability(eventId),"revision",revision,"serverTime",java.time.Instant.now());}
 @PostMapping("/api/bookings/holds") public Map<String,Object> hold(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Hold body){String email=jwt.getClaimAsString("email");if(email==null||email.isBlank())throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED,"Please sign in again to continue booking");return engine.hold(UUID.fromString(jwt.getSubject()),body.eventId(),body.seatIds(),body.zoneItems(),email);}
 @GetMapping({"/api/bookings/{id}","/api/bookings/holds/{id}"}) public Map<String,Object> booking(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return engine.booking(id,UUID.fromString(jwt.getSubject()));}
 @PostMapping("/api/bookings/{id}/confirm") public Map<String,Object> confirm(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestHeader("Idempotency-Key") String key,@Valid @RequestBody Confirm body){return engine.confirm(UUID.fromString(jwt.getSubject()),id,key,body.paymentMode());}
 @PostMapping("/api/bookings/{id}/cancel") public Map<String,Object> cancel(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return payments.cancel(UUID.fromString(jwt.getSubject()),id);}
 @DeleteMapping("/api/bookings/holds/{id}") public Map<String,Object> release(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return engine.cancel(UUID.fromString(jwt.getSubject()),id);}
 @GetMapping("/api/bookings") public List<Map<String,Object>> history(@AuthenticationPrincipal Jwt jwt){return engine.history(UUID.fromString(jwt.getSubject()));}
 @GetMapping("/api/bookings/{id}/tickets") public Object tickets(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){return engine.booking(id,UUID.fromString(jwt.getSubject())).get("tickets");}
 @GetMapping("/api/admin/bookings") @PreAuthorize("hasRole('ADMIN')") public List<Map<String,Object>> all(){return engine.all();}

}
