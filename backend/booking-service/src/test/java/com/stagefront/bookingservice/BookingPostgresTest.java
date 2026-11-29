package com.stagefront.bookingservice;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/** These tests execute the real SQL locking engine; Docker is required. */
@Testcontainers
class BookingPostgresTest {
    @Container static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");
    static HikariDataSource source;
    JdbcTemplate db;
    BookingEngine engine; EventLookup lookup;
    final UUID user = UUID.randomUUID();

    @BeforeAll static void schema() throws Exception {
        var config = new HikariConfig();
        config.setJdbcUrl(postgres.getJdbcUrl());config.setUsername(postgres.getUsername());config.setPassword(postgres.getPassword());config.setMaximumPoolSize(24);
        source = new HikariDataSource(config);
        new JdbcTemplate(source).execute(new ClassPathResource("db/migration/V1__bookings.sql").getContentAsString(StandardCharsets.UTF_8));
        new JdbcTemplate(source).execute(new ClassPathResource("db/migration/V2__razorpay_payments.sql").getContentAsString(StandardCharsets.UTF_8));
        new JdbcTemplate(source).execute(new ClassPathResource("db/migration/V4__zone_pass_inventory.sql").getContentAsString(StandardCharsets.UTF_8));
        new JdbcTemplate(source).execute(new ClassPathResource("db/migration/V5__booking_emails_and_event_reviews.sql").getContentAsString(StandardCharsets.UTF_8));
    }
    @AfterAll static void close() { if (source != null) source.close(); }
    @BeforeEach void setup() throws Exception {
        db = new JdbcTemplate(source);db.execute("TRUNCATE event_reviews,booking_email_outbox,payment_events,payment_orders,tickets,booking_seats,inventory,bookings,inventory_events RESTART IDENTITY CASCADE");
        var events = mock(EventLookup.class);lookup=events;
        var event = Map.<String,Object>of("id", "test", "title", "Test event", "price", 1000, "start_time", Instant.now().plusSeconds(604800).toString());
        when(events.event("test")).thenReturn(event);when(events.onSale("test")).thenReturn(event);
        when(events.seats("test")).thenReturn(List.of(Map.of("seat_id","A1","section","STANDARD"),Map.of("seat_id","A2","section","STANDARD")));
        var redis = mock(RedisLease.class);when(redis.acquire(anyString(),anyList())).thenReturn(() -> {});
        engine = new BookingEngine(db,new TransactionTemplate(new DataSourceTransactionManager(source)),redis,events,600,true);
        engine.ensureInventory("test");
    }
    @Test void oneWinnerAmong100SimultaneousSeatRequests() throws Exception {
        // Isolate contention from wall-clock expiry when a loaded/suspended developer host pauses the test.
        var lease=mock(RedisLease.class);when(lease.acquire(anyString(),anyList())).thenReturn(()->{});
        engine=new BookingEngine(db,new TransactionTemplate(new DataSourceTransactionManager(source)),lease,lookup,86400,true);
        var start = new CountDownLatch(1);var ready = new CountDownLatch(100);var successes = new AtomicInteger();var conflicts = new AtomicInteger();
        try(var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var tasks = new ArrayList<Future<?>>();
            for(int i=0;i<100;i++) tasks.add(pool.submit(() -> {ready.countDown();try {start.await();engine.hold(UUID.randomUUID(),"test",List.of("A1"));successes.incrementAndGet();}catch(ResponseStatusException e){if(e.getStatusCode().value()==409)conflicts.incrementAndGet();else throw e;}catch(InterruptedException e){Thread.currentThread().interrupt();throw new RuntimeException(e);}}));
            assertTrue(ready.await(10,TimeUnit.SECONDS));start.countDown();for(var task:tasks)task.get(60,TimeUnit.SECONDS);
        }
        assertEquals(1,successes.get());assertEquals(99,conflicts.get());
        assertEquals(1,db.queryForObject("SELECT count(*) FROM inventory WHERE seat_id='A1' AND state='HELD'",Integer.class));
    }
    @Test void failedMultiSeatHoldDoesNotReserveOtherSeat() {
        engine.hold(user,"test",List.of("A1"));
        assertThrows(ResponseStatusException.class,()->engine.hold(UUID.randomUUID(),"test",List.of("A1","A2")));
        assertEquals("AVAILABLE",db.queryForObject("SELECT state FROM inventory WHERE seat_id='A2'",String.class));
    }
    @Test void confirmationIsIdempotentAndCancellationReleasesSeats() {
        var id=(UUID)engine.hold(user,"test",List.of("A1")).get("id");
        engine.confirm(user,id,"same-key","DEMO");engine.confirm(user,id,"same-key","DEMO");
        assertEquals(1,db.queryForObject("SELECT count(*) FROM tickets",Integer.class));
        engine.cancel(user,id);
        assertEquals("AVAILABLE",db.queryForObject("SELECT state FROM inventory WHERE seat_id='A1'",String.class));
        assertEquals("CANCELLED",db.queryForObject("SELECT status FROM tickets",String.class));
    }
    @Test void successfulBookingQueuesOneConfirmationEmailForTheCustomer() {
        var id=(UUID)engine.hold(user,"test",List.of("A1"),"buyer@example.test").get("id");
        engine.confirm(user,id,"email-key","DEMO");engine.confirm(user,id,"email-key","DEMO");
        assertEquals(1,db.queryForObject("SELECT count(*) FROM booking_email_outbox WHERE booking_id=? AND recipient_email='buyer@example.test'",Integer.class,id));
        assertEquals("Test event",db.queryForObject("SELECT event_title FROM booking_email_outbox WHERE booking_id=?",String.class,id));
        assertEquals(1,db.queryForObject("SELECT ticket_count FROM booking_email_outbox WHERE booking_id=?",Integer.class,id));
        assertFalse(engine.booking(id,user).containsKey("customer_email"));
    }
    @Test void confirmedBookerCanCreateAndUpdateAnEventReview() {
        var id=(UUID)engine.hold(user,"test",List.of("A1")).get("id");
        engine.confirm(user,id,"review-key","DEMO");
        var controller=new EventReviewController(db);
        var jwt=org.springframework.security.oauth2.jwt.Jwt.withTokenValue("review-test").header("alg","HS256").subject(user.toString()).build();
        controller.save("test",jwt,new EventReviewController.Review(4,"A great event"));
        controller.save("test",jwt,new EventReviewController.Review(5,"Loved this event"));
        var ratings=(Map<?,?>)controller.reviews("test",jwt);
        assertEquals(1,ratings.get("reviewCount"));
        assertEquals(5.0,((Number)ratings.get("averageRating")).doubleValue());
        assertEquals(true,ratings.get("eligible"));
        var outsider=org.springframework.security.oauth2.jwt.Jwt.withTokenValue("other-review").header("alg","HS256").subject(UUID.randomUUID().toString()).build();
        assertThrows(ResponseStatusException.class,()->controller.save("test",outsider,new EventReviewController.Review(5,"Not eligible")));
    }
    @Test void expiredHoldCannotConfirmAndSeatCanBeReheld() {
        var id=(UUID)engine.hold(user,"test",List.of("A1")).get("id");
        db.update("UPDATE bookings SET expires_at=now()-interval '1 second' WHERE id=?",id);
        assertThrows(ResponseStatusException.class,()->engine.confirm(user,id,"expired","DEMO"));
        engine.expire();assertEquals("EXPIRED",engine.booking(id,user).get("status"));
        assertDoesNotThrow(()->engine.hold(UUID.randomUUID(),"test",List.of("A1")));
    }
    @Test void anotherUserCannotReadOrConfirmBooking() {
        var id=(UUID)engine.hold(user,"test",List.of("A1")).get("id");
        assertThrows(Exception.class,()->engine.booking(id,UUID.randomUUID()));
        assertThrows(ResponseStatusException.class,()->engine.confirm(UUID.randomUUID(),id,"stolen","DEMO"));
    }
    @Test void expiryRacingWithConfirmationCannotIssueTicket() throws Exception {
        var id=(UUID)engine.hold(user,"test",List.of("A1")).get("id");db.update("UPDATE bookings SET expires_at=now()-interval '1 second' WHERE id=?",id);
        try(var pool=Executors.newFixedThreadPool(2)) {
            var expire=pool.submit(engine::expire);
            var confirm=pool.submit(()->assertThrows(ResponseStatusException.class,()->engine.confirm(user,id,"racing","DEMO")));
            expire.get(10,TimeUnit.SECONDS);confirm.get(10,TimeUnit.SECONDS);
        }
        assertEquals(0,db.queryForObject("SELECT count(*) FROM tickets",Integer.class));
    }

    private PaymentService payments(RazorpayClient provider){return new PaymentService(db,new TransactionTemplate(new DataSourceTransactionManager(source)),engine,provider,new com.fasterxml.jackson.databind.ObjectMapper(),"webhook-test-secret");}
    private UUID paymentOrder(UUID booking){var id=UUID.randomUUID();db.update("INSERT INTO payment_orders(id,booking_id,user_id,provider_order_id,amount,status) VALUES(?,?,?,'order_test',105900,'CREATED')",id,booking,user);return id;}
    private Map<String,Object> captured(){return Map.of("id","pay_test","order_id","order_test","status","captured","amount",105900,"currency","INR");}
    @Test void capturedPaymentConfirmsExactlyOnce(){var booking=(UUID)engine.hold(user,"test",List.of("A1"),"buyer@example.test").get("id");paymentOrder(booking);var service=payments(mock(RazorpayClient.class));service.settle(captured());service.settle(captured());assertEquals("CONFIRMED",engine.booking(booking,user).get("status"));assertEquals(1,db.queryForObject("SELECT count(*) FROM tickets",Integer.class));assertEquals("CAPTURED",db.queryForObject("SELECT status FROM payment_orders",String.class));assertEquals(1,db.queryForObject("SELECT count(*) FROM booking_email_outbox WHERE recipient_email='buyer@example.test'",Integer.class));}
    @Test void latePaymentQueuesRefundWithoutSellingReallocatedSeat(){var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");paymentOrder(booking);db.update("UPDATE bookings SET expires_at=now()-interval '1 second' WHERE id=?",booking);engine.expire();engine.hold(UUID.randomUUID(),"test",List.of("A1"));payments(mock(RazorpayClient.class)).settle(captured());assertEquals("REFUND_REQUIRED",db.queryForObject("SELECT status FROM payment_orders",String.class));assertEquals(0,db.queryForObject("SELECT count(*) FROM tickets",Integer.class));}
    @Test void amountMismatchNeverIssuesTickets(){var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");paymentOrder(booking);var payment=new HashMap<String,Object>(captured());payment.put("amount",1);assertThrows(ResponseStatusException.class,()->payments(mock(RazorpayClient.class)).settle(payment));assertEquals(0,db.queryForObject("SELECT count(*) FROM tickets",Integer.class));}
    @Test void uncapturedPaymentCannotConfirm(){var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");paymentOrder(booking);var payment=new HashMap<String,Object>(captured());payment.put("status","authorized");payments(mock(RazorpayClient.class)).settle(payment);assertEquals("HELD",engine.booking(booking,user).get("status"));}
    @Test void cancellationQueuesOneFullRefund(){var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");paymentOrder(booking);var service=payments(mock(RazorpayClient.class));service.settle(captured());service.cancel(user,booking);service.cancel(user,booking);assertEquals("REFUND_REQUIRED",db.queryForObject("SELECT status FROM payment_orders",String.class));assertEquals("AVAILABLE",db.queryForObject("SELECT state FROM inventory WHERE seat_id='A1'",String.class));}
    @Test void forgedWebhookIsRejectedBeforeAnyProviderCall(){var provider=mock(RazorpayClient.class);assertThrows(ResponseStatusException.class,()->payments(provider).webhook("{}".getBytes(StandardCharsets.UTF_8),"00".repeat(32),"evt_fake"));verify(provider,never()).request(anyString(),anyString(),any());}
    @Test void cancelledEventAutomaticallyInvalidatesTicketsAndQueuesRefund(){var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");paymentOrder(booking);var service=payments(mock(RazorpayClient.class));service.settle(captured());when(lookup.cancelledEvents()).thenReturn(List.of("test"));service.cancelledEvents();assertEquals("CANCELLED",engine.booking(booking,user).get("status"));assertEquals("REFUND_REQUIRED",db.queryForObject("SELECT status FROM payment_orders",String.class));assertEquals("CANCELLED",db.queryForObject("SELECT status FROM tickets",String.class));}

    @Test void liveProviderCannotChargeAnOriginalSampleEvent(){var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");when(lookup.event("test")).thenReturn(Map.of("is_sample",true));var provider=mock(RazorpayClient.class);when(provider.enabled()).thenReturn(true);when(provider.mode()).thenReturn("live");var exception=assertThrows(ResponseStatusException.class,()->payments(provider).create(user,booking));assertEquals(409,exception.getStatusCode().value());verify(provider,never()).request(anyString(),anyString(),any());}
    @Test void duplicateCheckoutCreatesOnlyOneProviderOrder(){var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");var provider=mock(RazorpayClient.class);when(provider.enabled()).thenReturn(true);when(provider.mode()).thenReturn("test");when(provider.key()).thenReturn("rzp_test_fixture");when(provider.request(eq("POST"),eq("/orders"),any())).thenReturn(Map.of("id","order_test"));var service=payments(provider);assertEquals(service.create(user,booking).get("orderId"),service.create(user,booking).get("orderId"));verify(provider,times(1)).request(eq("POST"),eq("/orders"),any());}
    @Test void duplicateSignedWebhookCannotIssueDuplicateTickets() throws Exception {var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");paymentOrder(booking);var provider=mock(RazorpayClient.class);when(provider.request(eq("GET"),eq("/payments/pay_test"),isNull())).thenReturn(captured());byte[] raw="{\"event\":\"payment.captured\",\"payload\":{\"payment\":{\"entity\":{\"id\":\"pay_test\"}}}}".getBytes(StandardCharsets.UTF_8);var mac=javax.crypto.Mac.getInstance("HmacSHA256");mac.init(new javax.crypto.spec.SecretKeySpec("webhook-test-secret".getBytes(StandardCharsets.UTF_8),"HmacSHA256"));String signature=java.util.HexFormat.of().formatHex(mac.doFinal(raw));var service=payments(provider);service.webhook(raw,signature,"evt_same");service.webhook(raw,signature,"evt_same");assertEquals(1,db.queryForObject("SELECT count(*) FROM tickets",Integer.class));assertEquals(1,db.queryForObject("SELECT count(*) FROM payment_events",Integer.class));verify(provider,times(1)).request(eq("GET"),eq("/payments/pay_test"),isNull());}
    @Test void ambiguousRefundIsMarkedForReviewAndNotRepeated(){var booking=(UUID)engine.hold(user,"test",List.of("A1")).get("id");paymentOrder(booking);db.update("UPDATE payment_orders SET provider_payment_id='pay_test',status='REFUND_REQUIRED',updated_at=now()-interval '1 minute'");var provider=mock(RazorpayClient.class);when(provider.enabled()).thenReturn(true);when(provider.request(eq("POST"),eq("/payments/pay_test/refund"),any())).thenThrow(new IllegalStateException("timeout"));var service=payments(provider);service.reconcile();service.reconcile();assertEquals("REVIEW",db.queryForObject("SELECT status FROM payment_orders",String.class));verify(provider,times(1)).request(eq("POST"),eq("/payments/pay_test/refund"),any());}

    private void zoneEvent(int goldCapacity,int silverCapacity) {
        var event=Map.<String,Object>of("id","passes","admission_mode","ZONE_PASSES","price",500,"start_time",Instant.now().plusSeconds(604800).toString());
        when(lookup.event("passes")).thenReturn(event);when(lookup.onSale("passes")).thenReturn(event);
        when(lookup.seats("passes")).thenReturn(List.of(
            Map.of("zone_id","gold","zone_name","Gold","price",1500,"capacity",goldCapacity,"admission_type","FIRST_COME_SEATED"),
            Map.of("zone_id","silver","zone_name","Silver","price",500,"capacity",silverCapacity,"admission_type","STANDING")));
        engine.ensureInventory("passes");
    }
    private Map<String,Object> passHold(UUID buyer,String zone,int quantity) {
        return engine.hold(buyer,"passes",null,List.of(new BookingEngine.ZoneItem(zone,quantity)));
    }
    @Test void lastZonePassHasOneWinnerUnderConcurrentRequests() throws Exception {
        zoneEvent(1,2);var start=new CountDownLatch(1);var ready=new CountDownLatch(30);var wins=new AtomicInteger();var conflicts=new AtomicInteger();
        try(var pool=Executors.newFixedThreadPool(30)) {
            var tasks=new ArrayList<Future<?>>();for(int n=0;n<30;n++)tasks.add(pool.submit(()->{ready.countDown();try{start.await();passHold(UUID.randomUUID(),"gold",1);wins.incrementAndGet();}catch(ResponseStatusException ex){assertEquals(409,ex.getStatusCode().value());conflicts.incrementAndGet();}catch(InterruptedException ex){Thread.currentThread().interrupt();throw new RuntimeException(ex);}}));
            assertTrue(ready.await(10,TimeUnit.SECONDS));start.countDown();for(var future:tasks)future.get(60,TimeUnit.SECONDS);
        }
        assertEquals(1,wins.get());assertEquals(29,conflicts.get());
        assertEquals(1,db.queryForObject("SELECT count(*) FROM inventory WHERE event_id='passes' AND zone_id='gold' AND state='HELD'",Integer.class));
    }
    @Test void mixedZonePricesAndLabelsArePersistedWithoutLeakingTokenNumbers() {
        zoneEvent(2,3);var result=engine.hold(user,"passes",null,List.of(new BookingEngine.ZoneItem("gold",1),new BookingEngine.ZoneItem("silver",2)));
        assertEquals("ZONE_PASSES",result.get("admission_mode"));assertEquals(2500,((Number)result.get("subtotal")).intValue());assertEquals(125,((Number)result.get("fee")).intValue());assertEquals(23,((Number)result.get("tax")).intValue());assertEquals(2648,((Number)result.get("total")).intValue());assertEquals(List.of(),result.get("seats"));
        var id=(UUID)result.get("id");db.update("UPDATE inventory SET zone_name='Changed' WHERE event_id='passes'");
        var confirmed=engine.confirm(user,id,"passes-idempotent","DEMO");engine.confirm(user,id,"passes-idempotent","DEMO");
        var output=confirmed.toString();assertFalse(output.contains("zone:gold:"));assertFalse(output.contains("seat_id"));assertTrue(output.contains("Gold"));assertFalse(output.contains("Changed"));
        assertEquals(3,db.queryForObject("SELECT count(*) FROM tickets WHERE booking_id=?",Integer.class,id));
    }
    @Test void passExpiryAndCancellationRestoreZoneCapacity() {
        zoneEvent(2,2);var first=(UUID)passHold(user,"gold",2).get("id");db.update("UPDATE bookings SET expires_at=now()-interval '1 second' WHERE id=?",first);
        assertThrows(ResponseStatusException.class,()->engine.confirm(user,first,"expired-pass","DEMO"));
        var second=(UUID)passHold(UUID.randomUUID(),"gold",2).get("id");engine.expire();
        assertEquals(2,db.queryForObject("SELECT count(*) FROM inventory WHERE hold_id=?",Integer.class,second));
        UUID buyer=(UUID)db.queryForMap("SELECT user_id FROM bookings WHERE id=?",second).get("user_id");engine.confirm(buyer,second,"active-pass","DEMO");engine.cancel(buyer,second);
        var zones=engine.zoneAvailability("passes");var gold=zones.stream().filter(z->z.get("id").equals("gold")).findFirst().orElseThrow();assertEquals(2,((Number)gold.get("available")).intValue());assertEquals(0,((Number)gold.get("sold")).intValue());assertEquals(List.of(),engine.availability("passes",user));
    }
    @Test void failedMultiZoneRequestDoesNotHoldOtherZone() {
        zoneEvent(1,2);passHold(UUID.randomUUID(),"silver",2);
        assertThrows(ResponseStatusException.class,()->engine.hold(user,"passes",null,List.of(new BookingEngine.ZoneItem("gold",1),new BookingEngine.ZoneItem("silver",1))));
        assertEquals(0,db.queryForObject("SELECT count(*) FROM inventory WHERE event_id='passes' AND zone_id='gold' AND state='HELD'",Integer.class));
    }
    @Test void passValidationRejectsSeatBypassMixedModesWrongZoneAndOversizedQuantities() {
        zoneEvent(2,2);
        assertThrows(ResponseStatusException.class,()->engine.hold(user,"passes",List.of("zone:gold:000001")));
        assertThrows(ResponseStatusException.class,()->engine.hold(user,"passes",List.of("A1"),List.of(new BookingEngine.ZoneItem("gold",1))));
        assertThrows(ResponseStatusException.class,()->passHold(user,"missing",1));
        assertThrows(ResponseStatusException.class,()->passHold(user,"gold",0));
        assertThrows(ResponseStatusException.class,()->passHold(user,"gold",7));
        assertThrows(ResponseStatusException.class,()->engine.hold(user,"passes",null,List.of(new BookingEngine.ZoneItem("gold",1),new BookingEngine.ZoneItem("gold",1))));
        assertThrows(ResponseStatusException.class,()->engine.hold(user,"test",null,List.of(new BookingEngine.ZoneItem("gold",1))));
        assertEquals(0,db.queryForObject("SELECT count(*) FROM bookings",Integer.class));
    }
    @Test void capturedZonePaymentUsesExistingVerifiedPaymentAndRefundLifecycle() {
        zoneEvent(1,2);var id=(UUID)passHold(user,"gold",1).get("id");var order=UUID.randomUUID();long amount=((Number)engine.booking(id,user).get("total")).longValue()*100;
        db.update("INSERT INTO payment_orders(id,booking_id,user_id,provider_order_id,amount,status) VALUES(?,?,?,'zone_order',?,'CREATED')",order,id,user,amount);
        var service=payments(mock(RazorpayClient.class));var captured=Map.<String,Object>of("id","zone_payment","order_id","zone_order","status","captured","amount",amount,"currency","INR");service.settle(captured);service.settle(captured);
        assertEquals("CONFIRMED",engine.booking(id,user).get("status"));assertEquals(1,db.queryForObject("SELECT count(*) FROM tickets",Integer.class));service.cancel(user,id);assertEquals("REFUND_REQUIRED",db.queryForObject("SELECT status FROM payment_orders",String.class));assertEquals("AVAILABLE",db.queryForObject("SELECT state FROM inventory WHERE event_id='passes' AND zone_id='gold'",String.class));
    }
}
