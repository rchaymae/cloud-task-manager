package com.chaymae.taskmanager.chat;

import com.chaymae.taskmanager.chat.ChatDtos.ChatRequest;
import com.chaymae.taskmanager.chat.ChatDtos.ChatResponse;
import com.chaymae.taskmanager.security.CurrentUserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;
    private final CurrentUserService currentUser;

    /** Ask the assistant a question about your projects and tasks. */
    @PostMapping
    public ChatResponse chat(@Valid @RequestBody ChatRequest request) {
        return chatService.chat(currentUser.get(), request);
    }
}
