package com.dormisync.dormitory_management.DTO;

import com.dormisync.dormitory_management.Entity.User;

import java.time.Instant;

/** Returned by sign-in and sign-up. Send "token" as "Authorization: Bearer <token>" on later requests. */
public record AuthResponse(String token, Instant expiresAt, User user) {
}
