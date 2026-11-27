package com.dormisync.dormitory_management.Controller;

import com.dormisync.dormitory_management.DTO.AuthResponse;
import com.dormisync.dormitory_management.DTO.ChangePasswordRequest;
import com.dormisync.dormitory_management.DTO.LoginRequest;
import com.dormisync.dormitory_management.DTO.RegisterRequest;
import com.dormisync.dormitory_management.DTO.UpdateProfileRequest;
import com.dormisync.dormitory_management.Entity.User;
import com.dormisync.dormitory_management.Security.CurrentUser;
import com.dormisync.dormitory_management.Security.TokenService;
import com.dormisync.dormitory_management.Service.AuthService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final TokenService tokenService;
    private final CurrentUser currentUser;

    public AuthController(AuthService authService, TokenService tokenService, CurrentUser currentUser) {
        this.authService = authService;
        this.tokenService = tokenService;
        this.currentUser = currentUser;
    }

    /** Checks the email/password and that the account belongs on the given login page. Public. */
    @PostMapping("/login")
    public AuthResponse login(@RequestBody LoginRequest request) {
        return withToken(authService.login(request));
    }

    /** Public sign-up for tenants. Always creates a TENANT account and signs them in. */
    @PostMapping("/register")
    public AuthResponse register(@RequestBody RegisterRequest request) {
        return withToken(authService.registerTenant(request));
    }

    /** The signed-in user's account. */
    @GetMapping("/me")
    public User me() {
        return authService.getUser(currentUser.id());
    }

    @PutMapping("/me")
    public User updateProfile(@RequestBody UpdateProfileRequest request) {
        return authService.updateProfile(currentUser.id(), request);
    }

    @PostMapping("/password")
    public ResponseEntity<Void> changePassword(@RequestBody ChangePasswordRequest request) {
        authService.changePassword(currentUser.id(), request);
        return ResponseEntity.noContent().build();
    }

    private AuthResponse withToken(User user) {
        TokenService.IssuedToken token = tokenService.issue(user);
        return new AuthResponse(token.value(), token.expiresAt(), user);
    }
}
