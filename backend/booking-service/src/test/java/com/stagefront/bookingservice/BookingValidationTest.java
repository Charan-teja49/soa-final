package com.stagefront.bookingservice;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BookingValidationTest {
    private final BookingEngine engine = new BookingEngine(null, null, null, mock(EventLookup.class), 600, true);
    @Test void rejectsEmptySelection() {
        var error = assertThrows(ResponseStatusException.class, () -> engine.hold(UUID.randomUUID(), "event", List.of()));
        assertEquals(400, error.getStatusCode().value());
    }
    @Test void rejectsDuplicateSeats() {
        assertThrows(ResponseStatusException.class, () -> engine.hold(UUID.randomUUID(), "event", List.of("A1", "A1")));
    }
    @Test void limitsSeatsPerHold() {
        assertThrows(ResponseStatusException.class, () -> engine.hold(UUID.randomUUID(), "event", List.of("A1", "A2", "A3", "A4", "A5", "A6", "A7")));
    }
    @Test void rejectsFractionalAndStringPassQuantities() throws Exception {
        var json=new com.fasterxml.jackson.databind.ObjectMapper();
        assertThrows(com.fasterxml.jackson.core.JsonProcessingException.class,()->json.readValue("{\"zoneId\":\"gold\",\"quantity\":1.5}",BookingEngine.ZoneItem.class));
        assertThrows(com.fasterxml.jackson.core.JsonProcessingException.class,()->json.readValue("{\"zoneId\":\"gold\",\"quantity\":\"2\"}",BookingEngine.ZoneItem.class));
        assertEquals(2,json.readValue("{\"zoneId\":\"gold\",\"quantity\":2}",BookingEngine.ZoneItem.class).quantity());
    }
}
