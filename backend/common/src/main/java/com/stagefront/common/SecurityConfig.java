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
 @Bean io.swagger.v3.oas.models.OpenAPI openApi() {
  return new io.swagger.v3.oas.models.OpenAPI()
   .info(new io.swagger.v3.oas.models.info.Info().title("StageFront API").version("1.0").description("StageFront events, accounts and booking APIs."))
   .addServersItem(new io.swagger.v3.oas.models.servers.Server().url("/"))
   .components(new io.swagger.v3.oas.models.Components().addSecuritySchemes("bearerAuth",new io.swagger.v3.oas.models.security.SecurityScheme().type(io.swagger.v3.oas.models.security.SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")));
 }

 @Bean org.springdoc.core.customizers.OpenApiCustomizer secureOperations() {
  return api -> api.getPaths().forEach((path, item) -> item.readOperationsMap().forEach((method, operation) -> {
   boolean publicAuth = java.util.Set.of("/api/auth/register", "/api/auth/login", "/api/auth/refresh", "/api/auth/logout", "/api/payments/webhook").contains(path);
   boolean publicGet = method == io.swagger.v3.oas.models.PathItem.HttpMethod.GET && (path.startsWith("/api/events/") || path.equals("/api/events") || path.startsWith("/api/venues/") || path.equals("/api/venues") || path.equals("/api/payments/config"));
   if (!publicAuth && !publicGet) operation.addSecurityItem(new io.swagger.v3.oas.models.security.SecurityRequirement().addList("bearerAuth"));
  }));
 }
 @Bean JwtDecoder jwtDecoder(@Value("${stagefront.jwt-secret}") String secret) {
  if(secret.length()<32) throw new IllegalStateException("JWT secret must contain at least 32 characters");
  var decoder=NimbusJwtDecoder.withSecretKey(new SecretKeySpec(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8),"HmacSHA256")).macAlgorithm(MacAlgorithm.HS256).build();
  decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer("stagefront")); return decoder;
 }
 @Bean SecurityFilterChain api(HttpSecurity http) throws Exception {
  var converter=new JwtAuthenticationConverter(); var roles=new JwtGrantedAuthoritiesConverter(); roles.setAuthoritiesClaimName("roles");roles.setAuthorityPrefix("ROLE_");converter.setJwtGrantedAuthoritiesConverter(roles);
  return http.csrf(c->c.disable()).sessionManagement(c->c.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
    .authorizeHttpRequests(a->a.requestMatchers("/actuator/health","/v3/api-docs/**","/v3/api-docs","/api/auth/register","/api/auth/login","/api/auth/refresh","/api/auth/logout","/api/payments/webhook").permitAll()
      .requestMatchers(org.springframework.http.HttpMethod.GET,"/api/events/**","/api/venues/**","/api/payments/config").permitAll().anyRequest().authenticated())
    .oauth2ResourceServer(o->o.jwt(j->j.jwtAuthenticationConverter(converter))).build();
 }
}
