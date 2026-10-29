package com.stagefront.bookingservice;

import java.time.Instant;import java.util.*;import org.springframework.stereotype.Component;import org.springframework.beans.factory.annotation.Value;import org.springframework.http.HttpStatus;import org.springframework.web.client.*;import org.springframework.web.server.ResponseStatusException;
@Component public class EventLookup {
 private final RestClient client;public EventLookup(@Value("${EVENT_SERVICE_URL:http://localhost:8082}") String url){client=RestClient.create(url);}
 @SuppressWarnings("unchecked") public Map<String,Object> event(String id){try{return client.get().uri("/api/events/{id}",id).retrieve().body(Map.class);}catch(RestClientResponseException e){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Event unavailable");}}
 @SuppressWarnings("unchecked") public List<Map<String,Object>> seats(String id){return client.get().uri("/api/events/{id}/seats",id).retrieve().body(List.class);}
 public List<String> cancelledEvents(){return client.get().uri("/api/events/cancellations").retrieve().body(new org.springframework.core.ParameterizedTypeReference<List<String>>(){});}
 public Map<String,Object> onSale(String id){var e=event(id);var now=Instant.now();var start=Instant.parse(e.get("sales_start_at").toString());var end=Instant.parse(e.get("sales_end_at").toString());if(!e.get("status").equals("ON_SALE")||now.isBefore(start)||!now.isBefore(end))throw new ResponseStatusException(HttpStatus.CONFLICT,"This event is not currently on sale");return e;}
}
