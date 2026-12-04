package com.chaymae.taskmanager.chat;

import com.anthropic.core.JsonValue;
import com.anthropic.models.messages.Tool;
import com.anthropic.models.messages.ToolUnion;
import com.chaymae.taskmanager.common.BadRequestException;
import com.chaymae.taskmanager.project.ProjectDtos.ProjectResponse;
import com.chaymae.taskmanager.project.ProjectDtos.ProjectStats;
import com.chaymae.taskmanager.project.ProjectService;
import com.chaymae.taskmanager.task.TaskDtos.TaskResponse;
import com.chaymae.taskmanager.task.TaskService;
import com.chaymae.taskmanager.task.TaskStatsService;
import com.chaymae.taskmanager.task.TaskStatus;
import com.chaymae.taskmanager.user.User;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The tools the chat assistant can call. Every tool goes through the normal services with the
 * logged-in user, so the assistant can only ever see projects that user owns or is a member of.
 * All tools are read-only.
 */
@Component
@RequiredArgsConstructor
public class ChatTools {

    static final String LIST_PROJECTS = "list_projects";
    static final String GET_PROJECT_STATS = "get_project_stats";
    static final String SEARCH_TASKS = "search_tasks";

    private static final int MAX_TASK_RESULTS = 30;

    private final ProjectService projectService;
    private final TaskService taskService;
    private final TaskStatsService statsService;

    /** Tool definitions sent to Claude. Kept in a fixed order so the request prefix stays cacheable. */
    public List<ToolUnion> definitions() {
        return List.of(
                ToolUnion.ofTool(tool(LIST_PROJECTS,
                        "List the projects the user owns or is a member of, with their id, name, description, "
                                + "owner and members. Call this first to find a project's id from its name.",
                        Map.of(), List.of())),
                ToolUnion.ofTool(tool(GET_PROJECT_STATS,
                        "Get statistics for one project: number of tasks to do, in progress and done, total, "
                                + "percent complete, and the overdue tasks (due date in the past and not done).",
                        Map.of("project_id", Map.of("type", "integer", "description", "Id from list_projects")),
                        List.of("project_id"))),
                ToolUnion.ofTool(tool(SEARCH_TASKS,
                        "Search the user's tasks. Every filter is optional (pass null to skip it): text matches "
                                + "the title or description, project_id limits to one project, status limits to "
                                + "one column. Returns at most " + MAX_TASK_RESULTS + " tasks.",
                        Map.of(
                                "query", Map.of("type", List.of("string", "null"),
                                        "description", "Words to look for in the title or description"),
                                "project_id", Map.of("type", List.of("integer", "null"),
                                        "description", "Id from list_projects"),
                                "status", Map.of("type", List.of("string", "null"),
                                        "enum", nullableEnum("TODO", "IN_PROGRESS", "DONE"))),
                        List.of("query", "project_id", "status"))));
    }

    /** Runs one tool for the given user and returns its result (a Java object, serialized to JSON by the caller). */
    public Object execute(User user, String name, JsonNode input) {
        return switch (name) {
            case LIST_PROJECTS -> projectService.list(user).stream().map(ChatTools::summary).toList();
            case GET_PROJECT_STATS -> projectStats(user, requiredLong(input, "project_id"));
            case SEARCH_TASKS -> searchTasks(user,
                    optionalText(input, "query"),
                    optionalLong(input, "project_id"),
                    optionalStatus(input));
            default -> throw new BadRequestException("Unknown tool: " + name);
        };
    }

    private Map<String, Object> projectStats(User user, Long projectId) {
        ProjectResponse project = projectService.get(user, projectId);
        ProjectStats stats = statsService.stats(projectId);
        LocalDate today = LocalDate.now();
        List<Map<String, Object>> overdue = taskService.list(user, projectId, null).stream()
                .filter(t -> t.status() != TaskStatus.DONE && t.dueDate() != null && t.dueDate().isBefore(today))
                .map(ChatTools::summary)
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("project", project.name());
        result.put("todo", stats.todo());
        result.put("inProgress", stats.inProgress());
        result.put("done", stats.done());
        result.put("total", stats.total());
        result.put("percentComplete", stats.total() == 0 ? 0 : Math.round(100.0 * stats.done() / stats.total()));
        result.put("overdueTasks", overdue);
        return result;
    }

    private Map<String, Object> searchTasks(User user, String query, Long projectId, TaskStatus status) {
        List<ProjectResponse> projects = projectId != null
                ? List.of(projectService.get(user, projectId))
                : projectService.list(user);
        String needle = query == null ? null : query.toLowerCase(Locale.ROOT);

        List<Map<String, Object>> matches = new ArrayList<>();
        int found = 0;
        for (ProjectResponse project : projects) {
            for (TaskResponse task : taskService.list(user, project.id(), status)) {
                if (needle != null && !contains(task.title(), needle) && !contains(task.description(), needle)) {
                    continue;
                }
                found++;
                if (matches.size() < MAX_TASK_RESULTS) {
                    Map<String, Object> row = summary(task);
                    row.put("project", project.name());
                    matches.add(row);
                }
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("totalMatches", found);
        result.put("tasks", matches);
        return result;
    }

    // ---- helpers ----

    private static Tool tool(String name, String description, Map<String, Object> properties, List<String> required) {
        Tool.InputSchema.Properties.Builder props = Tool.InputSchema.Properties.builder();
        properties.forEach((key, schema) -> props.putAdditionalProperty(key, JsonValue.from(schema)));
        return Tool.builder()
                .name(name)
                .description(description)
                .strict(true)
                .inputSchema(Tool.InputSchema.builder()
                        .properties(props.build())
                        .required(required)
                        .putAdditionalProperty("additionalProperties", JsonValue.from(false))
                        .build())
                .build();
    }

    private static List<Object> nullableEnum(String... values) {
        List<Object> list = new ArrayList<>(List.of(values));
        list.add(null);
        return list;
    }

    private static Map<String, Object> summary(ProjectResponse p) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", p.id());
        row.put("name", p.name());
        row.put("description", p.description());
        row.put("owner", p.owner().fullName());
        row.put("members", p.members().stream().map(m -> m.fullName()).toList());
        return row;
    }

    private static Map<String, Object> summary(TaskResponse t) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", t.id());
        row.put("title", t.title());
        row.put("description", t.description());
        row.put("status", t.status());
        row.put("priority", t.priority());
        row.put("dueDate", t.dueDate() == null ? null : t.dueDate().toString());
        return row;
    }

    private static boolean contains(String text, String needle) {
        return text != null && text.toLowerCase(Locale.ROOT).contains(needle);
    }

    private static Long requiredLong(JsonNode input, String field) {
        Long value = optionalLong(input, field);
        if (value == null) {
            throw new BadRequestException(field + " is required");
        }
        return value;
    }

    private static Long optionalLong(JsonNode input, String field) {
        JsonNode node = input == null ? null : input.get(field);
        return node == null || node.isNull() ? null : node.asLong();
    }

    private static String optionalText(JsonNode input, String field) {
        JsonNode node = input == null ? null : input.get(field);
        if (node == null || node.isNull() || node.asText().isBlank()) {
            return null;
        }
        return node.asText().trim();
    }

    private static TaskStatus optionalStatus(JsonNode input) {
        String value = optionalText(input, "status");
        if (value == null) {
            return null;
        }
        try {
            return TaskStatus.valueOf(value);
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("status must be TODO, IN_PROGRESS or DONE");
        }
    }
}
