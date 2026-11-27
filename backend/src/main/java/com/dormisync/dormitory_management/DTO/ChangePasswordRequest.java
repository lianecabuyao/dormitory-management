package com.dormisync.dormitory_management.DTO;

public record ChangePasswordRequest(String currentPassword, String newPassword) {
}
