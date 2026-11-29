package com.stagefront.common;

import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.*;
import org.springframework.security.web.SecurityFilterChain;
@Configuration @EnableMethodSecurity
public class SecurityConfig {
 @Bean JwtDecoder jwtDecoder(@Value("${stagefront.jwt-secret}") String secret) {
  if(secret.length()<32) throw new IllegalStateException("JWT secret must contain at least 32 characters");
  var decoder=NimbusJwtDecoder.withSecretKey(new SecretKeySpec(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8),"HmacSHA256")).macAlgorithm(MacAlgorithm.HS256).build();
  decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer("stagefront")); return decoder;
 }
 @Bean SecurityFilterChain api(HttpSecurity http) throws Exception {
  var converter=new JwtAuthenticationConverter(); var roles=new JwtGrantedAuthoritiesConverter(); roles.setAuthoritiesClaimName("roles");roles.setAuthorityPrefix("ROLE_");converter.setJwtGrantedAuthoritiesConverter(roles);
  return http.csrf(c->c.disable()).sessionManagement(c->c.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
    .authorizeHttpRequests(a->a.requestMatchers("/actuator/health","/api/auth/register","/api/auth/login","/api/auth/refresh","/api/auth/logout","/api/payments/webhook").permitAll()
      .requestMatchers(org.springframework.http.HttpMethod.POST,"/api/demo/booking-confirmations").permitAll()
      .requestMatchers(org.springframework.http.HttpMethod.GET,"/api/events/**","/api/venues/**","/api/payments/config").permitAll().anyRequest().authenticated())
    .oauth2ResourceServer(o->o.jwt(j->j.jwtAuthenticationConverter(converter))).build();
 }
}
