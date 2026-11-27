package com.dormisync.dormitory_management.DTO;

/** The parts of an account a user may change themselves (not email or role). */
public record UpdateProfileRequest(String firstName, String lastName, String contactNumber) {
}
