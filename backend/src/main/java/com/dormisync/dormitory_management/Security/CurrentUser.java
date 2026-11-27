package com.dormisync.dormitory_management.Security;

import com.dormisync.dormitory_management.Exception.ApiErrors;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Who is calling, and "is this theirs?" checks. Role rules live in SecurityConfig;
 * these checks stop a tenant from reading or changing another tenant's records.
 */
@Component
public class CurrentUser {

    public Long id() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            throw ApiErrors.forbidden("Please sign in first");
        }
        try {
            return Long.valueOf(auth.getName());
        } catch (NumberFormatException e) {
            throw ApiErrors.forbidden("Please sign in first");
        }
    }

    public boolean hasRole(String role) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_" + role));
    }

    /** Admins and landlords. */
    public boolean isStaff() {
        return hasRole("ADMIN") || hasRole("LANDLORD");
    }

    /** Staff may access any tenant's records; a tenant only their own. */
    public void requireSelfOrStaff(Long ownerId) {
        if (!isStaff() && !id().equals(ownerId)) {
            throw ApiErrors.forbidden("You can only access your own records");
        }
    }

    /** Only the tenant themself, e.g. paying rent or reserving a room in their name. */
    public void requireSelf(Long ownerId) {
        if (ownerId == null || !id().equals(ownerId)) {
            throw ApiErrors.forbidden("You can only do this for your own account");
        }
    }
}
