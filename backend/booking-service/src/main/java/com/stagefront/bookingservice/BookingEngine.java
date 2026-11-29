package com.stagefront.bookingservice;

import java.sql.Timestamp;import java.time.*;import java.util.*;import java.util.stream.*;import org.springframework.jdbc.core.JdbcTemplate;import org.springframework.stereotype.Service;import org.springframework.transaction.support.TransactionTemplate;import org.springframework.scheduling.annotation.Scheduled;import org.springframework.beans.factory.annotation.Value;import org.springframework.http.HttpStatus;import org.springframework.web.server.ResponseStatusException;
@Service public class BookingEngine {
 private final JdbcTemplate db;private final TransactionTemplate tx;private final RedisLease redis;private final EventLookup events;private final long holdSeconds;private final boolean demoPayments;
 public BookingEngine(JdbcTemplate db,TransactionTemplate tx,RedisLease redis,EventLookup events,@Value("${HOLD_SECONDS:600}") long holdSeconds,@Value("${DEMO_PAYMENTS:false}") boolean demoPayments){this.db=db;this.tx=tx;this.redis=redis;this.events=events;this.holdSeconds=holdSeconds;this.demoPayments=demoPayments;}
 public void ensureInventory(String event){
  var e=events.event(event);var definitions=events.seats(event);boolean zones="ZONE_PASSES".equals(e.get("admission_mode"));
  int expected=zones?definitions.stream().mapToInt(s->((Number)s.get("capacity")).intValue()).sum():definitions.size();
  if(db.queryForObject("SELECT count(*) FROM inventory WHERE event_id=?",Integer.class,event)==expected)return;
  var rows=new ArrayList<Object[]>();int base=((Number)e.get("price")).intValue();
  for(var s:definitions){if(zones){String zone=s.get("zone_id").toString();for(int n=1;n<=((Number)s.get("capacity")).intValue();n++)rows.add(new Object[]{event,"zone:"+zone+":"+String.format(java.util.Locale.ROOT,"%06d",n),s.get("price"),zone,s.get("zone_name"),s.get("admission_type")});}
   else {int price=(int)Math.round(base*(s.get("section").equals("VIP")?1.8:s.get("section").equals("PREMIUM")?1.35:1));rows.add(new Object[]{event,s.get("seat_id"),price,null,null,null});}}
  db.batchUpdate("INSERT INTO inventory(event_id,seat_id,price,state,zone_id,zone_name,admission_type) VALUES(?,?,?,'AVAILABLE',?,?,?) ON CONFLICT DO NOTHING",rows);
 }
 public List<Map<String,Object>> availability(String event,UUID user){ensureInventory(event);return db.queryForList("SELECT i.event_id,i.seat_id,i.price,i.version,CASE WHEN i.state='HELD' AND b.expires_at<=now() THEN 'AVAILABLE' ELSE i.state END AS state,CASE WHEN b.user_id=? AND b.status='HELD' AND b.expires_at>now() THEN b.id ELSE NULL END AS my_hold_id FROM inventory i LEFT JOIN bookings b ON i.hold_id=b.id WHERE i.event_id=? AND i.zone_id IS NULL ORDER BY i.seat_id",user,event);}
 public List<Map<String,Object>> zoneAvailability(String event){return db.queryForList("SELECT i.zone_id AS id,i.zone_name AS name,i.price,i.admission_type,count(*) AS capacity,count(*) FILTER(WHERE i.state='AVAILABLE' OR (i.state='HELD' AND b.expires_at<=now())) AS available,count(*) FILTER(WHERE i.state='HELD' AND b.expires_at>now()) AS held,count(*) FILTER(WHERE i.state='SOLD') AS sold FROM inventory i LEFT JOIN bookings b ON i.hold_id=b.id WHERE i.event_id=? AND i.zone_id IS NOT NULL GROUP BY i.zone_id,i.zone_name,i.price,i.admission_type ORDER BY i.zone_name,i.zone_id",event);}
 public record ZoneItem(String zoneId,@com.fasterxml.jackson.databind.annotation.JsonDeserialize(using=StrictQuantity.class) int quantity){}
 public static final class StrictQuantity extends com.fasterxml.jackson.databind.JsonDeserializer<Integer>{
  @Override public Integer deserialize(com.fasterxml.jackson.core.JsonParser parser,com.fasterxml.jackson.databind.DeserializationContext context) throws java.io.IOException{
   if(parser.currentToken()!=com.fasterxml.jackson.core.JsonToken.VALUE_NUMBER_INT)return (Integer)context.handleUnexpectedToken(Integer.class,parser);
   return parser.getIntValue();
  }
 }
 public Map<String,Object> hold(UUID user,String event,List<String> seats,List<ZoneItem> zoneItems){
  return hold(user,event,seats,zoneItems,null);
 }
 public Map<String,Object> hold(UUID user,String event,List<String> seats,List<ZoneItem> zoneItems,String email){
  boolean hasSeats=seats!=null&&!seats.isEmpty();boolean hasZones=zoneItems!=null&&!zoneItems.isEmpty();
  if(hasSeats==hasZones)throw error(400,"Choose either numbered seats or zone pass quantities");
  return hasZones?holdZones(user,event,zoneItems,email):hold(user,event,seats,email);
 }
 public Map<String,Object> hold(UUID user,String event,List<String> requested){return hold(user,event,requested,(String)null);}
 public Map<String,Object> hold(UUID user,String event,List<String> requested,String email){var detail=events.onSale(event);if(detail!=null&&"ZONE_PASSES".equals(detail.get("admission_mode")))throw error(400,"Choose zone pass quantities for this event; seat numbers are not assigned");if(requested==null||requested.isEmpty()||requested.size()>6||requested.stream().anyMatch(s->s==null||s.isBlank())||new HashSet<>(requested).size()!=requested.size())throw error(400,"Select between one and six distinct seats");ensureInventory(event);var seats=requested.stream().sorted().toList();try(var lease=redis.acquire(event,seats)){return tx.execute(status->{var rows=lockSeats(event,seats);if(rows.size()!=seats.size()||rows.stream().anyMatch(r->r.get("zone_id")!=null))throw error(400,"Seat not found");var now=Instant.now();for(var row:rows)if(!row.get("state").equals("AVAILABLE")){if(row.get("state").equals("SOLD"))throw error(409,"Seat "+row.get("seat_id")+" was just reserved. Please choose another seat.");var old=db.queryForMap("SELECT expires_at FROM bookings WHERE id=?",row.get("hold_id"));if(((Timestamp)old.get("expires_at")).toInstant().isAfter(now))throw error(409,"Seat "+row.get("seat_id")+" is currently held by another guest.");}return reserve(user,event,rows,"RESERVED_SEATING",email);});}catch(ResponseStatusException e){throw e;}catch(Exception e){throw new IllegalStateException(e);}}
 private Map<String,Object> holdZones(UUID user,String event,List<ZoneItem> requested,String email){
  var detail=events.onSale(event);if(detail==null||!"ZONE_PASSES".equals(detail.get("admission_mode")))throw error(400,"Choose numbered seats for this event");
  var ids=new HashSet<String>();long total=0;for(var item:requested){if(item==null||item.zoneId()==null||item.zoneId().isBlank()||item.quantity()<1||item.quantity()>6||!ids.add(item.zoneId()))throw error(400,"Choose valid, distinct zone quantities");total+=item.quantity();}
  if(total<1||total>6)throw error(400,"Select between one and six passes");ensureInventory(event);
  return tx.execute(status->{var rows=new ArrayList<Map<String,Object>>();var now=Timestamp.from(Instant.now());
   for(var item:requested.stream().sorted(Comparator.comparing(ZoneItem::zoneId)).toList()){
    if(db.queryForObject("SELECT count(*) FROM inventory WHERE event_id=? AND zone_id=?",Integer.class,event,item.zoneId())==0)throw error(400,"Admission zone not found");
    var allocated=db.queryForList("SELECT i.* FROM inventory i LEFT JOIN bookings b ON i.hold_id=b.id WHERE i.event_id=? AND i.zone_id=? AND (i.state='AVAILABLE' OR (i.state='HELD' AND b.expires_at<=?)) ORDER BY i.seat_id LIMIT ? FOR UPDATE OF i SKIP LOCKED",event,item.zoneId(),now,item.quantity());
    if(allocated.size()!=item.quantity())throw error(409,"This zone no longer has enough passes. Refresh availability and choose another quantity.");rows.addAll(allocated);
   }
   return reserve(user,event,rows,"ZONE_PASSES",email);
  });
 }
 private Map<String,Object> reserve(UUID user,String event,List<Map<String,Object>> rows,String mode,String email){
  int subtotal=rows.stream().mapToInt(r->((Number)r.get("price")).intValue()).sum();int fee=(int)Math.round(subtotal*.05);int tax=(int)Math.round(fee*.18);var id=UUID.randomUUID();
  db.update("INSERT INTO bookings(id,user_id,event_id,status,expires_at,subtotal,fee,tax,total,admission_mode,customer_email) VALUES(?,?,?,'HELD',?,?,?,?,?,?,?)",id,user,event,Timestamp.from(Instant.now().plusSeconds(holdSeconds)),subtotal,fee,tax,subtotal+fee+tax,mode,email);
  for(var row:rows){var token=row.get("seat_id");db.update("UPDATE inventory SET state='HELD',hold_id=?,version=version+1 WHERE event_id=? AND seat_id=?",id,event,token);db.update("INSERT INTO booking_seats(booking_id,event_id,seat_id,price,zone_id,zone_name,admission_type) VALUES(?,?,?,?,?,?,?)",id,event,token,row.get("price"),row.get("zone_id"),row.get("zone_name"),row.get("admission_type"));}
  changed(event);return booking(id,user);
 }
 public Map<String,Object> confirm(UUID user,UUID id,String key,String paymentMode){if(key==null||key.isBlank()||key.length()>100)throw error(400,"A valid idempotency key is required");return tx.execute(status->{var b=ownedLocked(id,user);if(b.get("status").equals("CONFIRMED"))return booking(id,user);if(!demoPayments||!"DEMO".equals(paymentMode))throw error(503,"Real payment verification is not configured. This installation supports explicitly enabled demo payments only.");if(!b.get("status").equals("HELD"))throw error(409,"This booking cannot be confirmed");var event=events.onSale(b.get("event_id").toString());var seatIds=seatIds(id);var rows=lockSeats(b.get("event_id").toString(),seatIds);if(!((Timestamp)b.get("expires_at")).toInstant().isAfter(Instant.now()))throw error(409,"Your hold has expired. Please choose your seats again.");for(var row:rows)if(!id.equals(row.get("hold_id"))||!row.get("state").equals("HELD"))throw error(409,"Your seats are no longer available");db.update("UPDATE bookings SET status='CONFIRMED',confirm_key=? WHERE id=?",key,id);for(var row:rows){db.update("UPDATE inventory SET state='SOLD',version=version+1 WHERE event_id=? AND seat_id=?",b.get("event_id"),row.get("seat_id"));db.update("INSERT INTO tickets VALUES(?,?,?,?,'ISSUED')",UUID.randomUUID(),id,b.get("event_id"),row.get("seat_id"));}queueConfirmation(id,event);changed(b.get("event_id").toString());return booking(id,user);});}

 public boolean settleCaptured(UUID id,String paymentId){return tx.execute(status->{
  var b=db.queryForMap("SELECT * FROM bookings WHERE id=? FOR UPDATE",id);
  if("CONFIRMED".equals(b.get("status")))return true;
  if(!"HELD".equals(b.get("status"))||!((Timestamp)b.get("expires_at")).toInstant().isAfter(Instant.now()))return false;
  Map<String,Object> event;try{event=events.onSale(b.get("event_id").toString());}catch(ResponseStatusException unavailable){if(unavailable.getStatusCode().value()<500)return false;throw unavailable;}
  var rows=lockSeats(b.get("event_id").toString(),seatIds(id));
  if(!((Timestamp)b.get("expires_at")).toInstant().isAfter(Instant.now())||rows.isEmpty()||rows.stream().anyMatch(row->!id.equals(row.get("hold_id"))||!"HELD".equals(row.get("state"))))return false;
  db.update("UPDATE bookings SET status='CONFIRMED',confirm_key=? WHERE id=?","razorpay:"+paymentId,id);
  for(var row:rows){db.update("UPDATE inventory SET state='SOLD',version=version+1 WHERE event_id=? AND seat_id=?",b.get("event_id"),row.get("seat_id"));db.update("INSERT INTO tickets VALUES(?,?,?,?,'ISSUED')",UUID.randomUUID(),id,b.get("event_id"),row.get("seat_id"));}
  queueConfirmation(id,event);
  changed(b.get("event_id").toString());return true;
 });}
 private void queueConfirmation(UUID bookingId,Map<String,Object> event){
  String title=Objects.toString(event.get("title"),event.get("id").toString());
  db.update("""
   INSERT INTO booking_email_outbox(booking_id,recipient_email,event_id,event_title,event_start,booking_total,ticket_count)
   SELECT b.id,b.customer_email,b.event_id,?,?,b.total,(SELECT count(*) FROM tickets WHERE booking_id=b.id)
   FROM bookings b WHERE b.id=? AND b.customer_email IS NOT NULL
   ON CONFLICT(booking_id) DO NOTHING
   """,title,Timestamp.from(Instant.parse(event.get("start_time").toString())),bookingId);
 }
 public Map<String,Object> cancel(UUID user,UUID id){return tx.execute(status->{var b=ownedLocked(id,user);if(b.get("status").equals("CANCELLED"))return booking(id,user);if(b.get("status").equals("EXPIRED"))throw error(409,"This hold already expired");var event=events.event(b.get("event_id").toString());if(b.get("status").equals("CONFIRMED")&&!Instant.parse(event.get("start_time").toString()).isAfter(Instant.now().plusSeconds(86400)))throw error(409,"Cancellation closes 24 hours before the event");lockSeats(b.get("event_id").toString(),seatIds(id));db.update("UPDATE bookings SET status='CANCELLED' WHERE id=?",id);db.update("UPDATE tickets SET status='CANCELLED' WHERE booking_id=?",id);db.update("UPDATE inventory SET state='AVAILABLE',hold_id=null,version=version+1 WHERE hold_id=?",id);changed(b.get("event_id").toString());return booking(id,user);});}
 public Map<String,Object> booking(UUID id,UUID user){
  var b=db.queryForMap("SELECT * FROM bookings WHERE id=? AND user_id=?",id,user);var out=new LinkedHashMap<>(b);out.remove("customer_email");
  if(b.get("status").equals("HELD")&&!((Timestamp)b.get("expires_at")).toInstant().isAfter(Instant.now()))out.put("status","EXPIRED");
  boolean zones="ZONE_PASSES".equals(b.get("admission_mode"));
  out.put("seats",zones?List.of():db.queryForList("SELECT seat_id,price FROM booking_seats WHERE booking_id=? ORDER BY seat_id",id));
  out.put("zone_items",zones?db.queryForList("SELECT zone_id,zone_name,admission_type,count(*) AS quantity,price AS unit_price,sum(price) AS total FROM booking_seats WHERE booking_id=? GROUP BY zone_id,zone_name,admission_type,price ORDER BY zone_name,zone_id",id):List.of());
  out.put("tickets",zones?db.queryForList("SELECT t.id,t.status,s.zone_id,s.zone_name,s.admission_type FROM tickets t JOIN booking_seats s ON t.booking_id=s.booking_id AND t.seat_id=s.seat_id WHERE t.booking_id=? ORDER BY s.zone_name,t.id",id):db.queryForList("SELECT id,seat_id,status FROM tickets WHERE booking_id=? ORDER BY seat_id",id));
  out.put("serverTime",Instant.now());var payments=db.queryForList("SELECT status,refund_id FROM payment_orders WHERE booking_id=?",id);out.put("payment_status",payments.isEmpty()?"UNPAID":payments.getFirst().get("status"));out.put("refund_status",payments.isEmpty()?"NONE":payments.getFirst().get("status").toString().startsWith("REFUND")?payments.getFirst().get("status"):"NONE");out.put("paymentMode",demoPayments?"DEMO":"RAZORPAY");return out;
 }
 public List<Map<String,Object>> history(UUID user){return db.queryForList("SELECT id FROM bookings WHERE user_id=? ORDER BY created_at DESC",user).stream().map(r->booking((UUID)r.get("id"),user)).toList();}
 public List<Map<String,Object>> all(){return db.queryForList("SELECT id,user_id FROM bookings ORDER BY created_at DESC LIMIT 500").stream().map(row->booking((UUID)row.get("id"),(UUID)row.get("user_id"))).toList();}
 @Scheduled(fixedDelay=10000) public void expire(){var ids=db.queryForList("SELECT id FROM bookings WHERE status='HELD' AND expires_at<=now() ORDER BY expires_at LIMIT 200",UUID.class);for(var id:ids)tx.executeWithoutResult(status->{var b=db.queryForMap("SELECT * FROM bookings WHERE id=? FOR UPDATE",id);if(!b.get("status").equals("HELD")||((Timestamp)b.get("expires_at")).toInstant().isAfter(Instant.now()))return;lockSeats(b.get("event_id").toString(),seatIds(id));db.update("UPDATE bookings SET status='EXPIRED' WHERE id=?",id);db.update("UPDATE inventory SET state='AVAILABLE',hold_id=null,version=version+1 WHERE hold_id=?",id);changed(b.get("event_id").toString());});}

 public boolean sampleEvent(String eventId){return Boolean.TRUE.equals(events.event(eventId).get("is_sample"));}
 public List<String> cancelledEvents(){return events.cancelledEvents();}
 public boolean eventCancelled(String eventId){return "CANCELLED".equals(events.event(eventId).get("status"));}
 public void cancelForEvent(UUID id){tx.executeWithoutResult(status->{var b=db.queryForMap("SELECT * FROM bookings WHERE id=? FOR UPDATE",id);if(!"CONFIRMED".equals(b.get("status")))return;lockSeats(b.get("event_id").toString(),seatIds(id));db.update("UPDATE bookings SET status='CANCELLED' WHERE id=?",id);db.update("UPDATE tickets SET status='CANCELLED' WHERE booking_id=?",id);db.update("UPDATE inventory SET state='AVAILABLE',hold_id=null,version=version+1 WHERE hold_id=?",id);changed(b.get("event_id").toString());});}
 public long revision(String event){return db.queryForObject("SELECT coalesce(max(id),0) FROM inventory_events WHERE event_id=?",Long.class,event);}
 private void changed(String event){db.update("INSERT INTO inventory_events(event_id) VALUES(?)",event);}
 private Map<String,Object> ownedLocked(UUID id,UUID user){var b=db.queryForMap("SELECT * FROM bookings WHERE id=? FOR UPDATE",id);if(!user.equals(b.get("user_id")))throw error(404,"Booking not found");return b;}
 private List<String> seatIds(UUID id){return db.queryForList("SELECT seat_id FROM booking_seats WHERE booking_id=? ORDER BY seat_id",String.class,id);}
 private List<Map<String,Object>> lockSeats(String event,List<String> seats){var args=new ArrayList<Object>();args.add(event);args.addAll(seats);return db.queryForList("SELECT * FROM inventory WHERE event_id=? AND seat_id IN ("+String.join(",",Collections.nCopies(seats.size(),"?"))+") ORDER BY seat_id FOR UPDATE",args.toArray());}
 private ResponseStatusException error(int code,String message){return new ResponseStatusException(HttpStatus.valueOf(code),message);}
}
