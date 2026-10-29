package com.stagefront.common;

import java.time.Instant;
import java.util.Map;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.dao.*;
@RestControllerAdvice public class ApiErrors {
 @ExceptionHandler(ResponseStatusException.class) ResponseEntity<?> status(ResponseStatusException e){return ResponseEntity.status(e.getStatusCode()).body(Map.of("message",e.getReason()==null?"Request failed":e.getReason(),"timestamp",Instant.now()));}
 @ExceptionHandler({MethodArgumentNotValidException.class,IllegalArgumentException.class}) ResponseEntity<?> invalid(Exception e){return ResponseEntity.badRequest().body(Map.of("message","Please check the submitted values","timestamp",Instant.now()));}
 @ExceptionHandler(DataIntegrityViolationException.class) ResponseEntity<?> conflict(Exception e){return ResponseEntity.status(409).body(Map.of("message","This operation conflicts with the current record. Refresh and try again.","timestamp",Instant.now()));}
 @ExceptionHandler(EmptyResultDataAccessException.class) ResponseEntity<?> missing(Exception e){return ResponseEntity.status(404).body(Map.of("message","Record not found","timestamp",Instant.now()));}
}
