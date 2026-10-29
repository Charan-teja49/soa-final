package com.stagefront.bookingservice;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** One scheduler serves subscribers; no dedicated thread is created for each guest. */
@RestController
public class AvailabilityStream {
 private final BookingEngine engine;
 private final Map<String,CopyOnWriteArrayList<SseEmitter>> subscriptions=new ConcurrentHashMap<>();
 public AvailabilityStream(BookingEngine engine){this.engine=engine;}
 @GetMapping(value="/api/events/{eventId}/stream",produces="text/event-stream")
 public SseEmitter connect(@PathVariable String eventId){
  // Validate before registering. The stream only contains revisions, never guest data.
  engine.ensureInventory(eventId);
  var list=subscriptions.computeIfAbsent(eventId,key->new CopyOnWriteArrayList<>());
  if(list.size()>=1000)throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,"Please use availability polling");
  var emitter=new SseEmitter(120000L);list.add(emitter);
  Runnable cleanup=()->{list.remove(emitter);if(list.isEmpty())subscriptions.remove(eventId,list);};
  emitter.onCompletion(cleanup);emitter.onTimeout(()->{cleanup.run();emitter.complete();});emitter.onError(error->cleanup.run());
  return emitter;
 }
 @Scheduled(fixedDelay=3000)
 public void revisions(){
  subscriptions.forEach((id,list)->{try{long revision=engine.revision(id);for(var emitter:list){try{emitter.send(SseEmitter.event().name("availability").id(Long.toString(revision)).data(Map.of("revision",revision)));}catch(IOException|IllegalStateException error){list.remove(emitter);emitter.complete();}}}catch(Exception unavailable){for(var emitter:list)emitter.complete();list.clear();}if(list.isEmpty())subscriptions.remove(id,list);});
 }
}
