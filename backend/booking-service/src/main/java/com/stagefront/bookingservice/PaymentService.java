package com.stagefront.bookingservice;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service public class PaymentService {
 private final JdbcTemplate db;private final TransactionTemplate tx;private final BookingEngine engine;private final RazorpayClient provider;private final ObjectMapper json;private final String webhookSecret;
 public PaymentService(JdbcTemplate db,TransactionTemplate tx,BookingEngine engine,RazorpayClient provider,ObjectMapper json,@Value("${RAZORPAY_WEBHOOK_SECRET:}") String webhookSecret){this.db=db;this.tx=tx;this.engine=engine;this.provider=provider;this.json=json;this.webhookSecret=webhookSecret;if(provider.enabled()&&"live".equals(provider.mode())&&webhookSecret.isBlank())throw new IllegalStateException("Live payments require a webhook verification secret");}
 public Map<String,Object> config(){return Map.of("enabled",provider.enabled(),"mode",provider.mode(),"provider","Razorpay");}
 public Map<String,Object> create(UUID user,UUID bookingId){
  if(!provider.enabled())throw fail(503,"Razorpay is not configured. Add test credentials on the server.");
  var booking=engine.booking(bookingId,user);
  if(!"HELD".equals(booking.get("status")))throw fail(409,"Your hold is not active. Select seats again.");
  if("live".equals(provider.mode())&&engine.sampleEvent(booking.get("event_id").toString()))throw fail(409,"Sample events cannot accept live payments. Create and verify a real event first.");
  long amount=Math.multiplyExact(((Number)booking.get("total")).longValue(),100L);
  if(amount<=0)throw fail(400,"Payment amount must be positive");
  var intentId=UUID.randomUUID();
  int inserted=db.update("INSERT INTO payment_orders(id,booking_id,user_id,amount) VALUES(?,?,?,?) ON CONFLICT(booking_id) DO NOTHING",intentId,bookingId,user,amount);
  if(inserted==0){var existing=owned(bookingId,user);if(existing.get("provider_order_id")!=null&&"CREATED".equals(existing.get("status")))return checkout(existing);throw fail(409,"Payment is already processing or requires review. Check booking status before retrying.");}
  try{var order=provider.request("POST","/orders",Map.of("amount",amount,"currency","INR","receipt",intentId.toString(),"notes",Map.of("booking_id",bookingId.toString())));
   db.update("UPDATE payment_orders SET provider_order_id=?,status='CREATED',updated_at=now() WHERE id=?",order.get("id"),intentId);return checkout(owned(bookingId,user));
  }catch(RuntimeException error){db.update("UPDATE payment_orders SET status='REVIEW',last_error='Order creation outcome unknown; reconcile provider receipt',updated_at=now() WHERE id=?",intentId);throw error;}
 }
 private Map<String,Object> checkout(Map<String,Object> order){return Map.of("orderId",order.get("provider_order_id"),"keyId",provider.key(),"amount",order.get("amount"),"currency","INR","mode",provider.mode());}
 public Map<String,Object> verify(UUID user,UUID bookingId,String orderId,String paymentId,String signature){
  var order=owned(bookingId,user);
  if(!Objects.equals(order.get("provider_order_id"),orderId)||!PaymentSignatures.valid(provider.secret(),(order.get("provider_order_id")+"|"+paymentId).getBytes(StandardCharsets.UTF_8),signature))throw fail(400,"Payment signature verification failed");
  settle(provider.request("GET","/payments/"+providerId(paymentId),null));return status(user,bookingId);
 }
 public Map<String,Object> status(UUID user,UUID bookingId){var order=owned(bookingId,user);return Map.of("paymentStatus",order.get("status"),"booking",engine.booking(bookingId,user),"mode",provider.mode());}
 private Map<String,Object> owned(UUID booking,UUID user){var rows=db.queryForList("SELECT * FROM payment_orders WHERE booking_id=? AND user_id=?",booking,user);if(rows.isEmpty())throw fail(404,"Payment order not found");return rows.getFirst();}
 private String providerId(String id){if(id==null||!id.matches("[A-Za-z0-9_]{1,100}"))throw fail(400,"Invalid provider reference");return id;}
 public void settle(Map<String,Object> payment){
  String orderId=String.valueOf(payment.get("order_id")),paymentId=providerId(String.valueOf(payment.get("id")));
  if(!"captured".equals(payment.get("status")))return;
  tx.executeWithoutResult(status->{var rows=db.queryForList("SELECT * FROM payment_orders WHERE provider_order_id=? FOR UPDATE",orderId);if(rows.isEmpty())throw fail(400,"Unknown payment order");var order=rows.getFirst();
   if(!"INR".equals(payment.get("currency"))||!(payment.get("amount") instanceof Number paid)||paid.longValue()!=((Number)order.get("amount")).longValue())throw fail(400,"Payment amount or currency mismatch");
   if(order.get("provider_payment_id")!=null&&!paymentId.equals(order.get("provider_payment_id")))throw fail(409,"Another payment is already attached to this order");
   if(Set.of("CAPTURED","REFUND_REQUIRED","REFUND_PROCESSING","REFUND_PENDING","REFUNDED","REVIEW").contains(order.get("status")))return;
   boolean confirmed=engine.settleCaptured((UUID)order.get("booking_id"),paymentId);
   db.update("UPDATE payment_orders SET provider_payment_id=?,status=?,updated_at=now() WHERE id=?",paymentId,confirmed?"CAPTURED":"REFUND_REQUIRED",order.get("id"));
  });
 }
 public Map<String,Object> cancel(UUID user,UUID bookingId){return tx.execute(status->{var orders=db.queryForList("SELECT * FROM payment_orders WHERE booking_id=? FOR UPDATE",bookingId);var result=engine.cancel(user,bookingId);if(!orders.isEmpty()&&"CAPTURED".equals(orders.getFirst().get("status")))db.update("UPDATE payment_orders SET status='REFUND_REQUIRED',updated_at=now() WHERE booking_id=?",bookingId);return result;});}
 public void webhook(byte[] body,String signature,String eventId){
  if(body.length>262144||!PaymentSignatures.valid(webhookSecret,body,signature))throw fail(400,"Invalid webhook signature");
  try{var root=json.readTree(body);String type=root.path("event").asText();
   if(eventId==null||eventId.isBlank()||eventId.length()>200)throw fail(400,"Webhook event ID required");
   if(Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM payment_events WHERE id=?)",Boolean.class,eventId)))return;
   if(type.equals("payment.captured")){String id=root.path("payload").path("payment").path("entity").path("id").asText();settle(provider.request("GET","/payments/"+providerId(id),null));}
   else if(type.startsWith("refund.")){String id=root.path("payload").path("refund").path("entity").path("id").asText();reconcileRefund(provider.request("GET","/refunds/"+providerId(id),null));}
   db.update("INSERT INTO payment_events(id,event_type) VALUES(?,?) ON CONFLICT DO NOTHING",eventId,type);
  }catch(ResponseStatusException e){throw e;}catch(Exception e){throw fail(400,"Invalid webhook payload");}
 }
 private void reconcileRefund(Map<String,Object> refund){if(!"processed".equals(refund.get("status")))return;db.update("UPDATE payment_orders SET status='REFUNDED',refund_id=?,updated_at=now() WHERE provider_payment_id=? AND amount=? AND status IN('REFUND_REQUIRED','REFUND_PROCESSING','REFUND_PENDING','REVIEW')",refund.get("id"),refund.get("payment_id"),refund.get("amount"));}
 @Scheduled(fixedDelay=30000) @SuppressWarnings("unchecked") public void reconcile(){
  if(!provider.enabled())return;
  for(var order:db.queryForList("SELECT * FROM payment_orders WHERE status IN('CREATED','REFUND_REQUIRED','REFUND_PROCESSING','REFUND_PENDING') AND updated_at<now()-interval '15 seconds' ORDER BY updated_at LIMIT 20")){
   try{String state=order.get("status").toString();
    if(state.equals("CREATED")){var payments=provider.request("GET","/orders/"+providerId(order.get("provider_order_id").toString())+"/payments",null);for(var item:(List<Map<String,Object>>)payments.getOrDefault("items",List.of()))if("captured".equals(item.get("status")))settle(provider.request("GET","/payments/"+providerId(item.get("id").toString()),null));}
    else if(state.equals("REFUND_REQUIRED")){
     if(db.update("UPDATE payment_orders SET status='REFUND_PROCESSING',updated_at=now() WHERE id=? AND status='REFUND_REQUIRED'",order.get("id"))==0)continue;
     // Full-refund request. A timeout enters review instead of blindly issuing a second refund.
     try{var refund=provider.request("POST","/payments/"+providerId(order.get("provider_payment_id").toString())+"/refund",Map.of("amount",order.get("amount"),"receipt",order.get("id").toString()));db.update("UPDATE payment_orders SET status=?,refund_id=?,updated_at=now() WHERE id=? AND status='REFUND_PROCESSING'","processed".equals(refund.get("status"))?"REFUNDED":"REFUND_PENDING",refund.get("id"),order.get("id"));}catch(Exception uncertain){db.update("UPDATE payment_orders SET status='REVIEW',last_error='Refund outcome uncertain; reconcile provider before retrying',updated_at=now() WHERE id=?",order.get("id"));}
    }else if(state.equals("REFUND_PENDING")&&order.get("refund_id")!=null)reconcileRefund(provider.request("GET","/refunds/"+providerId(order.get("refund_id").toString()),null));
    else if(state.equals("REFUND_PROCESSING")){var refunds=provider.request("GET","/payments/"+providerId(order.get("provider_payment_id").toString())+"/refunds",null);boolean found=false;for(var refund:(List<Map<String,Object>>)refunds.getOrDefault("items",List.of()))if(order.get("id").toString().equals(refund.get("receipt"))){found=true;db.update("UPDATE payment_orders SET status='REFUND_PENDING',refund_id=?,updated_at=now() WHERE id=? AND status='REFUND_PROCESSING'",refund.get("id"),order.get("id"));reconcileRefund(refund);}if(!found)db.update("UPDATE payment_orders SET status='REVIEW',last_error='Refund worker interrupted; manual reconciliation required',updated_at=now() WHERE id=? AND updated_at<now()-interval '2 minutes'",order.get("id"));}
   }catch(Exception unavailable){db.update("UPDATE payment_orders SET last_error='Provider unavailable; reconciliation will retry',updated_at=now() WHERE id=?",order.get("id"));}
  }
 }


 @Scheduled(fixedDelay=60000) public void cancelledEvents(){
  List<String> cancelled;try{cancelled=engine.cancelledEvents();}catch(Exception unavailable){return;}
  for(String eventId:cancelled){
   for(var row:db.queryForList("SELECT p.booking_id FROM payment_orders p JOIN bookings b ON p.booking_id=b.id WHERE p.status='CAPTURED' AND b.status='CONFIRMED' AND b.event_id=? ORDER BY p.updated_at LIMIT 100",eventId)){
    tx.executeWithoutResult(status->{var order=db.queryForMap("SELECT * FROM payment_orders WHERE booking_id=? FOR UPDATE",row.get("booking_id"));if(!"CAPTURED".equals(order.get("status")))return;engine.cancelForEvent((UUID)row.get("booking_id"));db.update("UPDATE payment_orders SET status='REFUND_REQUIRED',updated_at=now() WHERE booking_id=?",row.get("booking_id"));});
   }
  }
 }
 private ResponseStatusException fail(int code,String message){return new ResponseStatusException(HttpStatus.valueOf(code),message);}
}
