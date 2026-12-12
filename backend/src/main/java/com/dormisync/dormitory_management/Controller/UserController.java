package com.dormisync.dormitory_management.Controller;

import com.dormisync.dormitory_management.Entity.User;
import com.dormisync.dormitory_management.Enums.UserRole;
import com.dormisync.dormitory_management.Exception.ApiErrors;
import com.dormisync.dormitory_management.Security.CurrentUser;
import com.dormisync.dormitory_management.Service.UserService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService userService;
    private final CurrentUser currentUser;

    public UserController(UserService userService, CurrentUser currentUser) {
        this.userService = userService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public List<User> getAllUsers() {
        return userService.getAllUsers();
    }

    @GetMapping("/{id}")
    public User getUserById(@PathVariable Long id) {
        return userService.getUserById(id);
    }

    @PostMapping
    public User createUser(@RequestBody User user) {
        return userService.createUser(user);
    }

    @PutMapping("/{id}")
    public User updateUser(
            @PathVariable Long id,
            @RequestBody User user) {

        return userService.updateUser(id, user, currentUser.id());
    }

    @DeleteMapping("/{id}")
    public void deleteUser(@PathVariable Long id) {
        if (id.equals(currentUser.id())) {
            throw ApiErrors.badRequest("You can't delete your own account");
        }
        userService.deleteUser(id);
    }

    @GetMapping("/role/{role}")
    public List<User> getUsersByRole(
            @PathVariable UserRole role) {

        return userService.getUsersByRole(role);
    }
}
