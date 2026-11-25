package com.chaymae.taskmanager.auth;

import com.chaymae.taskmanager.auth.AuthDtos.AuthResponse;
import com.chaymae.taskmanager.auth.AuthDtos.LoginRequest;
import com.chaymae.taskmanager.auth.AuthDtos.RegisterRequest;
import com.chaymae.taskmanager.security.CurrentUserService;
import com.chaymae.taskmanager.user.UserSummary;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final CurrentUserService currentUser;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @GetMapping("/me")
    public UserSummary me() {
        return UserSummary.from(currentUser.get());
    }
}
