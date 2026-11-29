package com.stagefront.gateway;

import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusReactiveJwtDecoder;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;

@Configuration
public class GatewaySecurity {
    @Bean
    ReactiveJwtDecoder decoder(@Value("${JWT_SECRET}") String secret) {
        var decoder = NimbusReactiveJwtDecoder.withSecretKey(
            new SecretKeySpec(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8), "HmacSHA256"))
            .macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer("stagefront"));
        return decoder;
    }

    @Bean
    SecurityWebFilterChain security(ServerHttpSecurity http,
            @Value("${FRONTEND_ORIGIN:http://localhost:5173}") String origin,
            @Value("${DEMO_FRONTEND_ORIGIN:}") String demoOrigin) {
        var origins = new java.util.ArrayList<String>();
        origins.add(origin);
        if (!demoOrigin.isBlank() && !origins.contains(demoOrigin)) origins.add(demoOrigin);

        var cors = new CorsConfiguration();
        cors.setAllowedOrigins(origins);
        cors.setAllowedMethods(java.util.List.of("GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(java.util.List.of("Authorization", "Content-Type", "Idempotency-Key"));
        cors.setAllowCredentials(true);
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cors);

        return http.csrf(c -> c.disable()).cors(c -> c.configurationSource(source))
            .authorizeExchange(a -> a
                .pathMatchers("/actuator/health", "/api/auth/register", "/api/auth/login",
                    "/api/auth/refresh", "/api/auth/logout", "/api/payments/webhook").permitAll()
                .pathMatchers(org.springframework.http.HttpMethod.POST,
                    "/api/demo/booking-confirmations").permitAll()
                .pathMatchers(org.springframework.http.HttpMethod.GET,
                    "/api/events/**", "/api/venues/**", "/api/payments/config").permitAll()
                .anyExchange().authenticated())
            .oauth2ResourceServer(o -> o.jwt(j -> {})).build();
    }
}
