package com.stagefront.bookingservice;
import java.net.http.*;
import java.net.URI;
import java.time.Duration;
import java.nio.charset.StandardCharsets;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
@Component public class RazorpayClient {
 private final String key,secret;private final boolean liveAllowed;
 private final ObjectMapper json;private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
 public RazorpayClient(ObjectMapper json,@Value("${RAZORPAY_KEY_ID:}") String key,@Value("${RAZORPAY_KEY_SECRET:}") String secret,@Value("${ALLOW_LIVE_PAYMENTS:false}") boolean liveAllowed){this.json=json;this.key=key;this.secret=secret;this.liveAllowed=liveAllowed;}
 public String key(){return key;}public String secret(){return secret;}
 public boolean enabled(){return !secret.isBlank()&&(key.startsWith("rzp_test_")||liveAllowed&&key.startsWith("rzp_live_"));}
 public String mode(){return key.startsWith("rzp_live_")?"live":"test";}
 @SuppressWarnings("unchecked") public Map<String,Object> request(String method,String path,Map<String,Object> body){
  if(!enabled())throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Razorpay is not configured. Set server-side test keys first.");
  if(!path.matches("/(orders|payments|refunds)(/[a-zA-Z0-9_]+){0,3}"))throw new IllegalArgumentException("Invalid provider path");
  try{var builder=HttpRequest.newBuilder(URI.create("https://api.razorpay.com/v1"+path)).timeout(Duration.ofSeconds(15)).header("Authorization","Basic "+Base64.getEncoder().encodeToString((key+":"+secret).getBytes(StandardCharsets.UTF_8))).header("Content-Type","application/json");
   builder.method(method,body==null?HttpRequest.BodyPublishers.noBody():HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
   var response=http.send(builder.build(),HttpResponse.BodyHandlers.ofString());
   if(response.statusCode()<200||response.statusCode()>=300)throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Payment provider request could not be completed. Please check payment status before retrying.");
   return json.readValue(response.body(),Map.class);
  }catch(ResponseStatusException error){throw error;}catch(Exception error){if(error instanceof InterruptedException)Thread.currentThread().interrupt();throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Payment status is uncertain. Check My Bookings before trying again.");}
 }
}
