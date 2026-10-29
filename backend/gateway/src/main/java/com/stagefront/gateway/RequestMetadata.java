package com.stagefront.gateway;

import java.util.UUID;import org.springframework.cloud.gateway.filter.*;import org.springframework.core.Ordered;import org.springframework.stereotype.Component;import org.springframework.web.server.ServerWebExchange;import reactor.core.publisher.Mono;
@Component public class RequestMetadata implements GlobalFilter,Ordered {public int getOrder(){return -100;}public Mono<Void> filter(ServerWebExchange exchange,GatewayFilterChain chain){var id=UUID.randomUUID().toString();exchange.getResponse().getHeaders().set("X-Request-ID",id);return chain.filter(exchange.mutate().request(exchange.getRequest().mutate().headers(h->{h.remove("X-User-ID");h.set("X-Request-ID",id);}).build()).build());}}
