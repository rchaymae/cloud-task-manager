package com.chaymae.taskmanager.chat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class ChatDtos {

    private ChatDtos() {
    }

    /** One earlier message of the conversation, sent back by the browser so the assistant keeps context. */
    public record ChatTurn(
            @NotBlank @Pattern(regexp = "user|assistant") String role,
            @NotBlank @Size(max = 4000) String text) {
    }

    public record ChatRequest(
            @NotBlank @Size(max = 2000) String message,
            @Valid @Size(max = 20) List<ChatTurn> history) {
    }

    public record ChatResponse(String reply) {
    }
}
