package com.dormisync.dormitory_management.Security;

import com.dormisync.dormitory_management.Exception.GlobalExceptionHandler;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;

import java.io.IOException;
import java.util.Map;

/**
 * Who may call what. Every request (except sign-in, sign-up and room photos) must carry
 * "Authorization: Bearer <token>" from /api/auth/login.
 *
 * Role rules are here. "Is this record yours?" rules are in the controllers (see CurrentUser).
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {
    private static final String ADMIN = "ADMIN";
    private static final String LANDLORD = "LANDLORD";
    private static final String TENANT = "TENANT";

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, UserJwtConverter jwtConverter) throws Exception {
        http
                // No cookies or server sessions: the token is sent explicitly, so CSRF does not apply.
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(notSignedIn())
                        .accessDeniedHandler(notAllowed()))
                .oauth2ResourceServer(o -> o
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtConverter))
                        .authenticationEntryPoint(notSignedIn())
                        .accessDeniedHandler(notAllowed()))
                .authorizeHttpRequests(auth -> auth
                        // ---- Public ----
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register").permitAll()
                        .requestMatchers(HttpMethod.GET, "/uploads/rooms/**").permitAll()
                        .requestMatchers("/error").permitAll()

                        // ---- Own account (any signed-in user) ----
                        .requestMatchers("/api/auth/**").authenticated()

                        // ---- Users: admins only ----
                        .requestMatchers("/api/users/**").hasRole(ADMIN)

                        // ---- Rooms: everyone signed in can look, staff can change ----
                        .requestMatchers(HttpMethod.GET, "/api/rooms/**").authenticated()
                        .requestMatchers("/api/rooms/**").hasAnyRole(ADMIN, LANDLORD)

                        // ---- Reservations ----
                        .requestMatchers(HttpMethod.PUT, "/api/reservations/*/approve", "/api/reservations/*/reject").hasRole(ADMIN)
                        .requestMatchers(HttpMethod.GET, "/api/reservations", "/api/reservations/status/**").hasAnyRole(ADMIN, LANDLORD)
                        .requestMatchers(HttpMethod.POST, "/api/reservations").hasRole(TENANT)
                        .requestMatchers("/api/reservations/**").authenticated() // own records only (controller)

                        // ---- Leases ----
                        .requestMatchers(HttpMethod.GET, "/api/lease", "/api/lease/status/**").hasAnyRole(ADMIN, LANDLORD)
                        .requestMatchers(HttpMethod.GET, "/api/lease/**").authenticated() // own records only (controller)
                        .requestMatchers("/api/lease/**", "/api/lease").hasAnyRole(ADMIN, LANDLORD)

                        // ---- Bills ----
                        .requestMatchers(HttpMethod.GET, "/api/bills").hasAnyRole(ADMIN, LANDLORD)
                        .requestMatchers(HttpMethod.GET, "/api/bills/**").authenticated() // own records only (controller)
                        .requestMatchers("/api/bills/**").hasAnyRole(ADMIN, LANDLORD)

                        // ---- Payments ----
                        .requestMatchers(HttpMethod.GET, "/api/payments").hasAnyRole(ADMIN, LANDLORD)
                        .requestMatchers(HttpMethod.PUT, "/api/payments/*/confirm", "/api/payments/*/fail").hasAnyRole(ADMIN, LANDLORD)
                        .requestMatchers(HttpMethod.POST, "/api/payments").hasRole(TENANT)
                        .requestMatchers(HttpMethod.GET, "/api/payments/**").authenticated() // own records only (controller)

                        // ---- Maintenance ----
                        .requestMatchers(HttpMethod.GET, "/api/maintenance", "/api/maintenance/status/**").hasAnyRole(ADMIN, LANDLORD)
                        .requestMatchers(HttpMethod.PUT, "/api/maintenance/*/start", "/api/maintenance/*/resolve").hasAnyRole(ADMIN, LANDLORD)
                        .requestMatchers(HttpMethod.POST, "/api/maintenance").hasRole(TENANT)
                        .requestMatchers("/api/maintenance/**").authenticated() // cancel / own list (controller)

                        // ---- Sidebar badges ----
                        .requestMatchers("/api/counts/staff").hasAnyRole(ADMIN, LANDLORD)
                        .requestMatchers("/api/counts/tenant/**").authenticated() // own counts only (controller)

                        // Anything else (including new endpoints someone forgets to list) needs a sign-in.
                        .anyRequest().authenticated());

        return http.build();
    }

    /** 401: no token, or an expired/invalid one. */
    private static AuthenticationEntryPoint notSignedIn() {
        return (request, response, ex) -> {
            boolean sentToken = request.getHeader("Authorization") != null;
            writeError(request, response, HttpStatus.UNAUTHORIZED, sentToken
                    ? "Your session has expired. Please sign in again."
                    : "Please sign in first.");
        };
    }

    /** 403: signed in, but the role isn't allowed here. */
    private static AccessDeniedHandler notAllowed() {
        return (request, response, ex) ->
                writeError(request, response, HttpStatus.FORBIDDEN, "You don't have permission to do this.");
    }

    private static void writeError(HttpServletRequest request, HttpServletResponse response,
                                   HttpStatus status, String message) throws IOException {
        Map<String, Object> body = GlobalExceptionHandler.errorBody(status, message, request.getRequestURI());
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(toJson(body));
    }

    /** The error body only holds simple strings and numbers, so a tiny writer is enough. */
    private static String toJson(Map<String, Object> body) {
        StringBuilder json = new StringBuilder("{");
        body.forEach((key, value) -> {
            if (json.length() > 1) json.append(',');
            json.append('"').append(key).append("\":");
            if (value instanceof Number) {
                json.append(value);
            } else {
                json.append('"').append(String.valueOf(value).replace("\\", "\\\\").replace("\"", "\\\"")).append('"');
            }
        });
        return json.append('}').toString();
    }
}
