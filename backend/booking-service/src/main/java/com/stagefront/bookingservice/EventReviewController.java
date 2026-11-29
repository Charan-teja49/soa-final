package com.stagefront.bookingservice;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class EventReviewController {
    record Review(@Min(1) @Max(5) int rating, @NotBlank @Size(max=2000) String comment) {}

    private final JdbcTemplate db;

    public EventReviewController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/api/events/{eventId}/reviews")
    public Object reviews(@PathVariable String eventId, @AuthenticationPrincipal Jwt jwt) {
        var rows = db.queryForList("""
            SELECT r.user_id,r.rating,r.comment,r.updated_at
            FROM event_reviews r JOIN bookings b ON b.id=r.booking_id
            WHERE r.event_id=? AND b.status='CONFIRMED'
            ORDER BY r.updated_at DESC
            """, eventId);
        var visible = rows.stream().map(row -> java.util.Map.of(
            "rating", row.get("rating"), "comment", row.get("comment"), "updatedAt", row.get("updated_at")
        )).toList();
        var average = rows.stream().mapToInt(row -> ((Number) row.get("rating")).intValue()).average().orElse(0);
        var myReview = jwt == null ? null : rows.stream()
            .filter(row -> jwt.getSubject().equals(row.get("user_id").toString()))
            .findFirst()
            .map(row -> java.util.Map.of("rating", row.get("rating"), "comment", row.get("comment")))
            .orElse(null);
        var eligible = jwt != null && Boolean.TRUE.equals(db.queryForObject(
            "SELECT EXISTS(SELECT 1 FROM bookings WHERE user_id=? AND event_id=? AND status='CONFIRMED')",
            Boolean.class, UUID.fromString(jwt.getSubject()), eventId));
        var result = new java.util.LinkedHashMap<String, Object>();
        result.put("averageRating", average);
        result.put("reviewCount", rows.size());
        result.put("eligible", eligible);
        result.put("myReview", myReview);
        result.put("reviews", visible);
        return result;
    }

    @PutMapping("/api/events/{eventId}/reviews")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(@PathVariable String eventId, @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Review review) {
        var userId = UUID.fromString(jwt.getSubject());
        var bookingIds = db.queryForList(
            "SELECT id FROM bookings WHERE user_id=? AND event_id=? AND status='CONFIRMED' ORDER BY created_at DESC LIMIT 1",
            UUID.class, userId, eventId);
        if (bookingIds.isEmpty()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "A confirmed ticket is required to review this event");
        db.update("""
            INSERT INTO event_reviews(event_id,user_id,booking_id,rating,comment)
            VALUES(?,?,?,?,?)
            ON CONFLICT(event_id,user_id) DO UPDATE
            SET booking_id=excluded.booking_id,rating=excluded.rating,comment=excluded.comment,updated_at=now()
            """, eventId, userId, bookingIds.getFirst(), review.rating(), review.comment().strip());
    }
}
