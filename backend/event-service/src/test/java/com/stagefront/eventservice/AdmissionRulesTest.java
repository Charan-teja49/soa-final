package com.stagefront.eventservice;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
class AdmissionRulesTest {
    private AdmissionRules.ZoneInput zone(String id,String name,int capacity,String type){return new AdmissionRules.ZoneInput(id,name,999,capacity,type);}
    @Test void acceptsIndependentZonePricesAndAdmissionTypesWithinVenueCapacity(){assertDoesNotThrow(()->AdmissionRules.validate("ZONE_PASSES",List.of(zone("g","Gold",40,"FIRST_COME_SEATED"),zone("s","Silver",56,"STANDING")),96));}
    @Test void rejectsCombinedCapacityAboveVenue(){assertThrows(ResponseStatusException.class,()->AdmissionRules.validate("ZONE_PASSES",List.of(zone("g","Gold",60,"STANDING"),zone("s","Silver",60,"STANDING")),96));}
    @Test void rejectsDuplicateNamesAndUnsupportedAdmissionType(){assertThrows(ResponseStatusException.class,()->AdmissionRules.validate("ZONE_PASSES",List.of(zone("g"," Gold ",20,"STANDING"),zone("s","gold",20,"STANDING")),96));assertThrows(ResponseStatusException.class,()->AdmissionRules.validate("ZONE_PASSES",List.of(zone("g","Gold",20,"ASSIGNED")),96));}
    @Test void requiresZonesOnlyForZoneMode(){assertThrows(ResponseStatusException.class,()->AdmissionRules.validate("ZONE_PASSES",List.of(),96));assertThrows(ResponseStatusException.class,()->AdmissionRules.validate("RESERVED_SEATING",List.of(zone("g","Gold",20,"STANDING")),96));assertDoesNotThrow(()->AdmissionRules.validate(null,null,96));}
}
