package com.stagefront.eventservice;

import java.util.UUID;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
class FeedbackController {
    record Review(@Min(1) @Max(5) int rating, @NotBlank @Size(max=2000) String comment) {}
    private final JdbcTemplate db;

    FeedbackController(JdbcTemplate db) { this.db = db; }

    @PutMapping("/api/feedback")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void save(@AuthenticationPrincipal Jwt user, @Valid @RequestBody Review review) {
        db.update("""
            INSERT INTO project_feedback(user_id, rating, comment) VALUES (?, ?, ?)
            ON CONFLICT (user_id) DO UPDATE SET rating=excluded.rating, comment=excluded.comment
            """, UUID.fromString(user.getSubject()), review.rating(), review.comment().strip());
    }
}
