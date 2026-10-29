package com.stagefront.bookingservice;

import java.time.Duration;import java.util.*;import org.springframework.data.redis.core.StringRedisTemplate;import org.springframework.data.redis.core.script.DefaultRedisScript;import org.springframework.stereotype.Component;import org.springframework.http.HttpStatus;import org.springframework.web.server.ResponseStatusException;
@Component public class RedisLease {
 private final StringRedisTemplate redis;private static final DefaultRedisScript<Long> RELEASE=new DefaultRedisScript<>("if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end",Long.class);
 public RedisLease(StringRedisTemplate redis){this.redis=redis;}
 public AutoCloseable acquire(String event,List<String> seats){var token=UUID.randomUUID().toString();var acquired=new ArrayList<String>();try{for(var seat:seats){var key="seat-lock:"+event+":"+seat;if(!Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(key,token,Duration.ofSeconds(10))))throw new ResponseStatusException(HttpStatus.CONFLICT,"A selected seat is being reserved. Please try again.");acquired.add(key);}}catch(ResponseStatusException conflict){release(acquired,token);throw conflict;}catch(org.springframework.data.redis.RedisConnectionFailureException unavailable){release(acquired,token);/* PostgreSQL row locks remain authoritative. */}return ()->release(acquired,token);}
 private void release(List<String> keys,String token){for(var key:keys)try{redis.execute(RELEASE,List.of(key),token);}catch(Exception ignored){/* bounded TTL; do not fail a committed transaction */}}
}
