package com.dormisync.dormitory_management.Service;

import com.dormisync.dormitory_management.Exception.ApiErrors;
import com.dormisync.dormitory_management.Entity.User;
import com.dormisync.dormitory_management.Enums.UserRole;
import com.dormisync.dormitory_management.Repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class UserService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    static boolean isBcryptHash(String value) {
        return value != null && value.matches("^\\$2[aby]\\$\\d{2}\\$.{53}$");
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public User getUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() ->
                        ApiErrors.notFound("User not found"));
    }

    public User createUser(User user) {

        if (userRepository.existsByEmail(user.getEmail())) {
            throw ApiErrors.conflict("Email already exists");
        }
        if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw ApiErrors.badRequest("Password is required");
        }

        user.setPassword(passwordEncoder.encode(user.getPassword()));
        return userRepository.save(user);
    }

    /**
     * An admin edits another user's account.
     * - Admins edit their own account from My account, not here.
     * - The email must stay unique.
     * - Staff can switch between ADMIN and LANDLORD, but a tenant can't become staff
     *   (or the reverse), because their reservations, leases and bills belong to a tenant.
     * - The password only changes when a new one is given.
     */
    public User updateUser(Long id, User updatedUser, Long currentUserId) {

        if (id.equals(currentUserId)) {
            throw ApiErrors.badRequest("Edit your own account from My account");
        }

        User user = getUserById(id);

        String firstName = trimmed(updatedUser.getFirstName());
        String lastName = trimmed(updatedUser.getLastName());
        String email = trimmed(updatedUser.getEmail());
        if (firstName == null || lastName == null || email == null) {
            throw ApiErrors.badRequest("First name, last name and email are required");
        }

        if (!email.equalsIgnoreCase(user.getEmail()) && userRepository.existsByEmail(email)) {
            throw ApiErrors.conflict("Email already exists");
        }

        UserRole newRole = updatedUser.getRole() == null ? user.getRole() : updatedUser.getRole();
        boolean wasTenant = user.getRole() == UserRole.TENANT;
        boolean isTenant = newRole == UserRole.TENANT;
        if (wasTenant != isTenant) {
            throw ApiErrors.badRequest(wasTenant
                    ? "A tenant account can't be changed into a staff account. Create a new staff account instead."
                    : "A staff account can't be changed into a tenant account. Create a new tenant account instead.");
        }

        String newPassword = updatedUser.getPassword();
        if (newPassword != null && !newPassword.isBlank()) {
            if (newPassword.length() < 6) {
                throw ApiErrors.badRequest("The new password must be at least 6 characters");
            }
            user.setPassword(passwordEncoder.encode(newPassword));
        }

        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setEmail(email);
        user.setContactNumber(trimmed(updatedUser.getContactNumber()));
        user.setRole(newRole);

        return userRepository.save(user);
    }

    /** Trims text; blank becomes null. */
    private static String trimmed(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public void deleteUser(Long id) {

        User user = getUserById(id);

        userRepository.delete(user);
    }

    public List<User> getUsersByRole(UserRole role) {
        return userRepository.findByRole(role);
    }
}
