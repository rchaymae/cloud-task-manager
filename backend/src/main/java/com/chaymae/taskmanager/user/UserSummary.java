package com.chaymae.taskmanager.user;

public record UserSummary(Long id, String email, String fullName) {

    public static UserSummary from(User user) {
        return new UserSummary(user.getId(), user.getEmail(), user.getFullName());
    }
}
