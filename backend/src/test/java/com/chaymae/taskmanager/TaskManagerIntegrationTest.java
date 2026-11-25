package com.chaymae.taskmanager;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end API test against a real PostgreSQL started by Testcontainers.
 * Requires Docker to be running.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
class TaskManagerIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Test
    void unauthenticatedRequestsAreRejected() throws Exception {
        mvc.perform(get("/api/projects")).andExpect(status().isUnauthorized());
    }

    @Test
    void loginWithWrongPasswordFails() throws Exception {
        String email = uniqueEmail();
        register(email, "Sara");
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void fullCollaborationFlow() throws Exception {
        String ownerEmail = uniqueEmail();
        String memberEmail = uniqueEmail();
        String ownerToken = register(ownerEmail, "Owner");
        String memberToken = register(memberEmail, "Member");

        // Owner creates a project
        long projectId = idOf(mvc.perform(post("/api/projects").header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Website redesign\",\"description\":\"Q1 goals\"}"))
                .andExpect(status().isCreated())
                .andReturn());

        // The other user cannot see it yet
        mvc.perform(get("/api/projects/" + projectId).header("Authorization", bearer(memberToken)))
                .andExpect(status().isNotFound());

        // Owner adds them as a member
        mvc.perform(post("/api/projects/" + projectId + "/members").header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + memberEmail + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.members.length()").value(1));

        // Owner creates a task, then moves it to DONE
        long taskId = idOf(mvc.perform(post("/api/projects/" + projectId + "/tasks")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Design homepage\",\"priority\":\"HIGH\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("TODO"))
                .andReturn());

        mvc.perform(patch("/api/tasks/" + taskId + "/status").header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DONE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DONE"));

        // Stats reflect the change (cache is evicted on every task change)
        mvc.perform(get("/api/projects/" + projectId + "/stats").header("Authorization", bearer(memberToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.done").value(1))
                .andExpect(jsonPath("$.total").value(1));

        // The member was notified about the owner's activity; the owner was not notified about their own
        mvc.perform(get("/api/notifications/unread-count").header("Authorization", bearer(memberToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(3)); // added + task created + status changed
        mvc.perform(get("/api/notifications/unread-count").header("Authorization", bearer(ownerToken)))
                .andExpect(jsonPath("$.count").value(0));

        // Only the owner can delete the project
        mvc.perform(delete("/api/projects/" + projectId).header("Authorization", bearer(memberToken)))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/projects/" + projectId).header("Authorization", bearer(ownerToken)))
                .andExpect(status().isNoContent());
    }

    @Test
    void invalidTaskIsRejectedWithFieldErrors() throws Exception {
        String token = register(uniqueEmail(), "Dev");
        long projectId = idOf(mvc.perform(post("/api/projects").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"API\"}"))
                .andReturn());

        mvc.perform(post("/api/projects/" + projectId + "/tasks").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.title").exists());
    }

    // --- helpers ---

    private String register(String email, String name) throws Exception {
        MvcResult result = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"password123\",\"fullName\":\"" + name + "\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String token = json.readTree(result.getResponse().getContentAsString()).get("token").asText();
        assertThat(token).isNotBlank();
        return token;
    }

    private long idOf(MvcResult result) throws Exception {
        JsonNode node = json.readTree(result.getResponse().getContentAsString());
        return node.get("id").asLong();
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }

    private static String uniqueEmail() {
        return "user-" + UUID.randomUUID() + "@example.com";
    }
}
