package com.chaymae.taskmanager.task;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public final class TaskDtos {

    private TaskDtos() {
    }

    public record TaskRequest(
            @NotBlank @Size(max = 200) String title,
            @Size(max = 2000) String description,
            TaskStatus status,
            TaskPriority priority,
            LocalDate dueDate) {
    }

    public record StatusUpdateRequest(@NotNull TaskStatus status) {
    }

    public record TaskResponse(
            Long id,
            Long projectId,
            String title,
            String description,
            TaskStatus status,
            TaskPriority priority,
            LocalDate dueDate,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {

        public static TaskResponse from(Task t) {
            return new TaskResponse(
                    t.getId(), t.getProject().getId(), t.getTitle(), t.getDescription(),
                    t.getStatus(), t.getPriority(), t.getDueDate(), t.getCreatedAt(), t.getUpdatedAt());
        }
    }
}
