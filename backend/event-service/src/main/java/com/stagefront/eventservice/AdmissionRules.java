package com.stagefront.eventservice;

import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class AdmissionRules {
    static final String RESERVED = "RESERVED_SEATING";
    static final String ZONES = "ZONE_PASSES";
    public record ZoneInput(@Size(max=80) String id, @NotBlank @Size(max=60) String name,
                     @Min(1) @Max(1000000) int price, @Min(1) @Max(50000) int capacity,
                     @NotBlank String admissionType) {}
    static String mode(String mode) {
        if (mode == null || mode.isBlank()) return RESERVED;
        if (!Set.of(RESERVED,ZONES).contains(mode)) throw invalid("Choose reserved seating or zone passes");
        return mode;
    }
    static void validate(String mode, List<ZoneInput> zones, int venueCapacity) {
        mode = mode(mode);
        zones = zones == null ? List.of() : zones;
        if (RESERVED.equals(mode)) {
            if (!zones.isEmpty()) throw invalid("Reserved-seat events cannot contain admission zones");
            return;
        }
        if (zones.isEmpty() || zones.size()>20) throw invalid("Add between one and twenty admission zones");
        var names = new HashSet<String>();var ids = new HashSet<String>();long total=0;
        for (var zone:zones) {
            if (zone == null || zone.name()==null || zone.name().isBlank() || zone.name().strip().length()>60 ||
                zone.capacity()<1 || zone.capacity()>50000 || zone.price()<1 || zone.price()>1000000 ||
                !Set.of("FIRST_COME_SEATED","STANDING").contains(zone.admissionType()==null?"":zone.admissionType()))
                throw invalid("Each zone needs a name, price, capacity, and valid admission type");
            if (!names.add(zone.name().strip().toLowerCase(Locale.ROOT))) throw invalid("Zone names must be unique");
            if (zone.id()!=null && (!zone.id().matches("[A-Za-z0-9_-]{1,80}") || !ids.add(zone.id())))
                throw invalid("Zone identifiers must be valid and unique");
            total += zone.capacity();
        }
        if (total>venueCapacity) throw invalid("Combined zone capacity exceeds the venue capacity");
    }
    private static ResponseStatusException invalid(String message) {return new ResponseStatusException(HttpStatus.BAD_REQUEST,message);}
}
