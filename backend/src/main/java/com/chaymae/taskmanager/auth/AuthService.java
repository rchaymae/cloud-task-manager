package com.chaymae.taskmanager.auth;

import com.chaymae.taskmanager.auth.AuthDtos.AuthResponse;
import com.chaymae.taskmanager.auth.AuthDtos.LoginRequest;
import com.chaymae.taskmanager.auth.AuthDtos.RegisterRequest;
import com.chaymae.taskmanager.common.BadRequestException;
import com.chaymae.taskmanager.security.TokenService;
import com.chaymae.taskmanager.user.User;
import com.chaymae.taskmanager.user.UserRepository;
import com.chaymae.taskmanager.user.UserSummary;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new BadRequestException("An account with this email already exists");
        }
        User user = userRepository.save(new User(
                email,
                passwordEncoder.encode(request.password()),
                request.fullName().trim()));
        return new AuthResponse(tokenService.createToken(user), UserSummary.from(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .filter(u -> passwordEncoder.matches(request.password(), u.getPassword()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));
        return new AuthResponse(tokenService.createToken(user), UserSummary.from(user));
    }
}
