package com.chaymae.taskmanager.chat;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.errors.AnthropicException;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.errors.NoCredentialsException;
import com.anthropic.errors.PermissionDeniedException;
import com.anthropic.errors.RateLimitException;
import com.anthropic.errors.UnauthorizedException;
import com.anthropic.models.messages.ContentBlock;
import com.anthropic.models.messages.ContentBlockParam;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.MessageParam;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.ToolResultBlockParam;
import com.anthropic.models.messages.ToolUseBlock;
import com.chaymae.taskmanager.chat.ChatDtos.ChatRequest;
import com.chaymae.taskmanager.chat.ChatDtos.ChatResponse;
import com.chaymae.taskmanager.chat.ChatDtos.ChatTurn;
import com.chaymae.taskmanager.common.BadRequestException;
import com.chaymae.taskmanager.common.NotFoundException;
import com.chaymae.taskmanager.user.User;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Chat assistant backed by Claude. Claude answers questions about the user's projects by calling the
 * read-only tools in {@link ChatTools}; this class runs the tool loop until Claude gives a final answer.
 */
@Slf4j
@Service
public class ChatService {

    private static final int MAX_TOOL_ROUNDS = 8;
    private static final int MAX_HISTORY_TURNS = 10;

    private static final String SYSTEM_PROMPT = """
            You are the assistant inside Cloud Task Manager, a Kanban app where people organize tasks in \
            projects with three columns: To do, In progress and Done.

            You help the signed-in user find information about their own projects and tasks: search for a \
            project or a task, summarize a project, and give statistics (how many tasks are to do, in progress \
            or done, the percent complete, and overdue tasks).

            Use the tools to get real data before you answer, and base every number on tool results. When the \
            user names a project, call list_projects to find its id; if several projects could match, ask which \
            one they mean. If something is not in the data, say so plainly instead of guessing. You can only \
            read data: if the user asks you to create, change or delete something, tell them to do it on the \
            board.

            Answer in the same language as the user. Keep answers short and friendly: a sentence or two, then \
            a short bullet list when you give several numbers or tasks. Use plain text with simple "- " bullets; \
            do not use tables or headings.""";

    private final ChatTools tools;
    private final ObjectMapper objectMapper;
    private final String model;
    private volatile AnthropicClient client;

    public ChatService(ChatTools tools, ObjectMapper objectMapper,
                       @Value("${app.chat.model:claude-opus-5-5}") String model) {
        this.tools = tools;
        this.objectMapper = objectMapper;
        this.model = model;
    }

    public ChatResponse chat(User user, ChatRequest request) {
        List<MessageParam> messages = new ArrayList<>(history(request.history()));
        messages.add(MessageParam.ofUser(request.message().trim()));

        try {
            for (int round = 0; round < MAX_TOOL_ROUNDS; round++) {
                Message response = client().messages().create(params(messages));
                StopReason stopReason = response.stopReason().orElse(StopReason.END_TURN);

                if (StopReason.REFUSAL.equals(stopReason)) {
                    return new ChatResponse("Sorry, I can't help with that. Try asking about your projects or tasks.");
                }
                if (!StopReason.TOOL_USE.equals(stopReason)) {
                    return new ChatResponse(text(response));
                }

                // Send the assistant turn back unchanged (thinking blocks included), then the tool results.
                messages.add(response.toParam());
                List<ContentBlockParam> results = new ArrayList<>();
                for (ContentBlock block : response.content()) {
                    block.toolUse().ifPresent(toolUse -> results.add(runTool(user, toolUse)));
                }
                messages.add(MessageParam.ofUserOfContentBlockParams(results));
            }
            return new ChatResponse("Sorry, that question needed too many steps. Could you ask something more specific?");
        } catch (NoCredentialsException | UnauthorizedException | PermissionDeniedException e) {
            log.warn("Chat assistant is not configured: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "The chat assistant is not configured. Set ANTHROPIC_API_KEY on the backend.");
        } catch (RateLimitException e) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "The assistant is busy right now. Please try again in a minute.");
        } catch (AnthropicServiceException e) {
            log.error("Claude API error (status {})", e.statusCode(), e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The assistant is unavailable right now.");
        } catch (AnthropicException e) {
            log.error("Could not reach the Claude API", e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The assistant is unavailable right now.");
        }
    }

    private MessageCreateParams params(List<MessageParam> messages) {
        return MessageCreateParams.builder()
                .model(model)
                .maxTokens(16000L)
                .system(SYSTEM_PROMPT + "\n\nToday's date is " + LocalDate.now() + ".")
                .tools(tools.definitions())
                .outputConfig(OutputConfig.builder().effort(OutputConfig.Effort.MEDIUM).build())
                // If Claude declines a request, retry it on a fallback model chosen by the API.
                .putAdditionalHeader("anthropic-beta", "server-side-fallback-2026-07-01")
                .putAdditionalBodyProperty("fallbacks", JsonValue.from("default"))
                .messages(messages)
                .build();
    }

    private ContentBlockParam runTool(User user, ToolUseBlock toolUse) {
        ToolResultBlockParam.Builder result = ToolResultBlockParam.builder().toolUseId(toolUse.id());
        try {
            JsonNode input = toolUse._input().convert(JsonNode.class);
            Object output = tools.execute(user, toolUse.name(), input);
            result.content(objectMapper.writeValueAsString(output));
        } catch (NotFoundException | BadRequestException e) {
            result.content(e.getMessage()).isError(true);
        } catch (JsonProcessingException e) {
            log.error("Could not serialize the result of tool {}", toolUse.name(), e);
            result.content("The tool failed.").isError(true);
        }
        return ContentBlockParam.ofToolResult(result.build());
    }

    /** Earlier turns as plain text, starting with a user turn and alternating roles. */
    private static List<MessageParam> history(List<ChatTurn> turns) {
        List<MessageParam> messages = new ArrayList<>();
        if (turns == null) {
            return messages;
        }
        List<ChatTurn> recent = turns.subList(Math.max(0, turns.size() - MAX_HISTORY_TURNS), turns.size());
        String expected = "user";
        for (ChatTurn turn : recent) {
            if (!turn.role().equals(expected)) {
                continue;
            }
            messages.add(expected.equals("user")
                    ? MessageParam.ofUser(turn.text())
                    : MessageParam.ofAssistant(turn.text()));
            expected = expected.equals("user") ? "assistant" : "user";
        }
        // The new question is a user turn, so the history must end with an assistant turn.
        if (!messages.isEmpty() && expected.equals("assistant")) {
            messages.remove(messages.size() - 1);
        }
        return messages;
    }

    private static String text(Message response) {
        String text = response.content().stream()
                .flatMap(block -> block.text().stream())
                .map(textBlock -> textBlock.text())
                .collect(Collectors.joining("\n"))
                .trim();
        return text.isEmpty() ? "Sorry, I don't have an answer for that." : text;
    }

    /** Created on first use so the app still starts when no API key is configured. */
    private AnthropicClient client() {
        AnthropicClient c = client;
        if (c == null) {
            synchronized (this) {
                if (client == null) {
                    client = AnthropicOkHttpClient.fromEnv();
                }
                c = client;
            }
        }
        return c;
    }
}
