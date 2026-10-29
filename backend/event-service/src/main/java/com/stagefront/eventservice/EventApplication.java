package com.stagefront.eventservice;
import org.springframework.boot.*; import org.springframework.boot.autoconfigure.*; import org.springframework.context.annotation.Import; import org.springframework.scheduling.annotation.EnableScheduling; import com.stagefront.common.*;
@SpringBootApplication @Import({SecurityConfig.class,ApiErrors.class}) @EnableScheduling
public class EventApplication { public static void main(String[] args){ SpringApplication.run(EventApplication.class,args); } }
