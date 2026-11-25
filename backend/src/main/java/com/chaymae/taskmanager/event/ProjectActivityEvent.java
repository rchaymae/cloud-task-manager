package com.chaymae.taskmanager.event;

/**
 * Something happened in a project. Serialized as JSON and sent to the SQS queue,
 * then consumed by {@link SqsActivityListener} to create notifications.
 */
public record ProjectActivityEvent(
        ActivityType type,
        Long projectId,
        String projectName,
        Long taskId,
        String taskTitle,
        Long actorId,
        String actorName,
        String detail) {
}
