package com.chaymae.taskmanager;

import com.chaymae.taskmanager.chat.ChatTools;
import com.chaymae.taskmanager.common.NotFoundException;
import com.chaymae.taskmanager.project.ProjectDtos.ProjectRequest;
import com.chaymae.taskmanager.project.ProjectService;
import com.chaymae.taskmanager.task.TaskDtos.TaskRequest;
import com.chaymae.taskmanager.task.TaskPriority;
import com.chaymae.taskmanager.task.TaskService;
import com.chaymae.taskmanager.task.TaskStatus;
import com.chaymae.taskmanager.user.User;
import com.chaymae.taskmanager.user.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The chat assistant's tools: correct numbers, and no access to other people's projects. No Claude calls. */
@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
class ChatToolsIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired ChatTools tools;
    @Autowired ProjectService projectService;
    @Autowired TaskService taskService;
    @Autowired UserRepository users;
    @Autowired ObjectMapper json;

    @Test
    @SuppressWarnings("unchecked")
    void statsAndSearchUseTheUsersOwnData() {
        User owner = newUser("Owner");
        long projectId = projectService.create(owner, new ProjectRequest("Mobile app", null)).id();
        taskService.create(owner, projectId, new TaskRequest("Design login screen", null,
                TaskStatus.DONE, TaskPriority.HIGH, null));
        taskService.create(owner, projectId, new TaskRequest("Write API docs", "Swagger and README",
                TaskStatus.TODO, TaskPriority.LOW, LocalDate.now().minusDays(3)));

        List<Map<String, Object>> projects = (List<Map<String, Object>>) tools.execute(owner, "list_projects", null);
        assertThat(projects).extracting(p -> p.get("name")).containsExactly("Mobile app");

        Map<String, Object> stats = (Map<String, Object>) tools.execute(owner, "get_project_stats",
                input(Map.of("project_id", projectId)));
        assertThat(stats).containsEntry("done", 1L).containsEntry("todo", 1L).containsEntry("total", 2L)
                .containsEntry("percentComplete", 50L);
        assertThat((List<?>) stats.get("overdueTasks")).hasSize(1);

        Map<String, Object> search = (Map<String, Object>) tools.execute(owner, "search_tasks",
                input(Map.of("query", "swagger")));
        assertThat(search).containsEntry("totalMatches", 1);
    }

    @Test
    @SuppressWarnings("unchecked")
    void otherUsersProjectsAreInvisible() {
        User owner = newUser("Owner");
        User stranger = newUser("Stranger");
        long projectId = projectService.create(owner, new ProjectRequest("Secret project", null)).id();
        taskService.create(owner, projectId, new TaskRequest("Secret task", null, null, null, null));

        assertThat((List<?>) tools.execute(stranger, "list_projects", null)).isEmpty();
        assertThatThrownBy(() -> tools.execute(stranger, "get_project_stats", input(Map.of("project_id", projectId))))
                .isInstanceOf(NotFoundException.class);
        Map<String, Object> search = (Map<String, Object>) tools.execute(stranger, "search_tasks",
                input(Map.of("query", "secret")));
        assertThat(search).containsEntry("totalMatches", 0);
    }

    private JsonNode input(Map<String, Object> values) {
        return json.valueToTree(values);
    }

    private User newUser(String name) {
        User user = new User();
        user.setEmail(UUID.randomUUID() + "@example.com");
        user.setFullName(name);
        user.setPassword("not-used");
        return users.save(user);
    }
}
