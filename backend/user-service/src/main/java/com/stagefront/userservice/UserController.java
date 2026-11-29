package com.stagefront.userservice;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
@RestController public class UserController {
 private final JdbcTemplate db; private final JwtEncoder encoder; private final BCryptPasswordEncoder passwords=new BCryptPasswordEncoder(12); private final boolean secure; private final boolean selfAdminEnabled;
 public UserController(JdbcTemplate db,@Value("${stagefront.jwt-secret}") String secret,@Value("${COOKIE_SECURE:true}") boolean secure,@Value("${ALLOW_SELF_ADMIN_PROMOTION:false}") boolean selfAdminEnabled){this.db=db;this.encoder=new NimbusJwtEncoder(new ImmutableSecret<>(secret.getBytes(StandardCharsets.UTF_8)));this.secure=secure;this.selfAdminEnabled=selfAdminEnabled;}
 public record Register(@Email @NotBlank String email,@NotBlank @Size(max=80) String name,@Size(min=10,max=100) String password){}
 public record Login(@Email @NotBlank String email,@NotBlank String password){}
 public record Profile(@NotBlank @Size(max=80) String name){}
 @PostMapping("/api/auth/register") @Transactional public Map<String,Object> register(@Valid @RequestBody Register body,HttpServletResponse res){var id=UUID.randomUUID();db.update("INSERT INTO users(id,email,name,password_hash) VALUES(?,?,?,?)",id,body.email().toLowerCase(Locale.ROOT).strip(),body.name().strip(),passwords.encode(body.password()));return session(user(id),res);}
 @PostMapping("/api/auth/login") @Transactional public Map<String,Object> login(@Valid @RequestBody Login body,HttpServletResponse res){var rows=db.queryForList("SELECT * FROM users WHERE email=?",body.email().toLowerCase(Locale.ROOT).strip());if(rows.isEmpty()||!passwords.matches(body.password(),rows.getFirst().get("password_hash").toString())||!Boolean.TRUE.equals(rows.getFirst().get("active")))throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Email or password is incorrect");return session(rows.getFirst(),res);}
 @PostMapping("/api/auth/refresh") @Transactional public Map<String,Object> refresh(@CookieValue(value="stagefront_refresh",defaultValue="") String token,HttpServletResponse res){var rows=db.queryForList("DELETE FROM refresh_tokens WHERE token_hash=? AND expires_at>now() RETURNING user_id",hash(token));if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Please sign in again");var u=user((UUID)rows.getFirst().get("user_id"));if(!Boolean.TRUE.equals(u.get("active")))throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Account unavailable");return session(u,res);}
 @PostMapping("/api/auth/logout") public void logout(@CookieValue(value="stagefront_refresh",defaultValue="") String token,HttpServletResponse res){db.update("DELETE FROM refresh_tokens WHERE token_hash=?",hash(token));cookie(res,"",0);}
 @GetMapping("/api/auth/me") public Map<String,Object> me(@AuthenticationPrincipal Jwt jwt){return publicUser(user(UUID.fromString(jwt.getSubject())));}
 @PatchMapping("/api/users/me") public Map<String,Object> profile(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody Profile body){var id=UUID.fromString(jwt.getSubject());db.update("UPDATE users SET name=? WHERE id=?",body.name().strip(),id);return publicUser(user(id));}
 @PostMapping("/api/users/me/become-admin") @Transactional public Map<String,Object> becomeAdmin(@AuthenticationPrincipal Jwt jwt,HttpServletResponse res){
  if(!selfAdminEnabled)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Administrator conversion is disabled");
  var id=UUID.fromString(jwt.getSubject());
  if(db.update("UPDATE users SET role='ADMIN' WHERE id=? AND active=true",id)==0)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Account unavailable");
  db.update("DELETE FROM refresh_tokens WHERE user_id=?",id);
  db.update("INSERT INTO audit_log(actor_id,action,target_id) VALUES(?,?,?)",id,"SELF_ADMIN_PROMOTION",id);
  return session(user(id),res);
 }
 @GetMapping("/api/users/me/saved") public List<String> saved(@AuthenticationPrincipal Jwt jwt){return db.queryForList("SELECT event_id FROM saved_events WHERE user_id=?",String.class,UUID.fromString(jwt.getSubject()));}
 @PutMapping("/api/users/me/saved/{eventId}") public void save(@AuthenticationPrincipal Jwt jwt,@PathVariable String eventId){db.update("INSERT INTO saved_events VALUES(?,?) ON CONFLICT DO NOTHING",UUID.fromString(jwt.getSubject()),eventId);}
 @DeleteMapping("/api/users/me/saved/{eventId}") public void unsave(@AuthenticationPrincipal Jwt jwt,@PathVariable String eventId){db.update("DELETE FROM saved_events WHERE user_id=? AND event_id=?",UUID.fromString(jwt.getSubject()),eventId);}
 @GetMapping("/api/admin/users") @PreAuthorize("hasRole('ADMIN')") public List<Map<String,Object>> users(){return db.queryForList("SELECT id,email,name,role,active,created_at FROM users ORDER BY created_at DESC");}
 public record UserStatus(boolean active){}
 @PatchMapping("/api/admin/users/{id}/status") @PreAuthorize("hasRole('ADMIN')") @Transactional public void status(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestBody UserStatus body){if(jwt.getSubject().equals(id.toString()))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"You cannot disable your own account");if(db.update("UPDATE users SET active=? WHERE id=?",body.active(),id)==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"User not found");db.update("DELETE FROM refresh_tokens WHERE user_id=?",id);db.update("INSERT INTO audit_log(actor_id,action,target_id) VALUES(?,?,?)",UUID.fromString(jwt.getSubject()),"USER_STATUS",id);}
 private Map<String,Object> user(UUID id){return db.queryForMap("SELECT * FROM users WHERE id=?",id);}
 private Map<String,Object> publicUser(Map<String,Object> u){return Map.of("id",u.get("id"),"name",u.get("name"),"email",u.get("email"),"role",u.get("role"));}
 private Map<String,Object> session(Map<String,Object> u,HttpServletResponse res){var now=Instant.now();var claims=JwtClaimsSet.builder().issuer("stagefront").subject(u.get("id").toString()).issuedAt(now).expiresAt(now.plusSeconds(900)).claim("email",u.get("email")).claim("roles",List.of(u.get("role"))).build();var jwt=encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),claims)).getTokenValue();var bytes=new byte[48];new SecureRandom().nextBytes(bytes);var refresh=Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);db.update("INSERT INTO refresh_tokens VALUES(?,?,?)",hash(refresh),u.get("id"),java.sql.Timestamp.from(now.plusSeconds(604800)));cookie(res,refresh,604800);return Map.of("accessToken",jwt,"expiresIn",900,"user",publicUser(u));}
 private String hash(String raw){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));}catch(NoSuchAlgorithmException e){throw new IllegalStateException(e);}}
 private void cookie(HttpServletResponse res,String value,int seconds){res.addHeader(HttpHeaders.SET_COOKIE,ResponseCookie.from("stagefront_refresh",value).httpOnly(true).secure(secure).sameSite("Strict").path("/api/auth").maxAge(seconds).build().toString());}
}
