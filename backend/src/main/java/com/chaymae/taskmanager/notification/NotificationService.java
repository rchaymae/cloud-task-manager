package com.chaymae.taskmanager.notification;

import com.chaymae.taskmanager.common.NotFoundException;
import com.chaymae.taskmanager.event.ProjectActivityEvent;
import com.chaymae.taskmanager.project.ProjectRepository;
import com.chaymae.taskmanager.user.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final ProjectRepository projectRepository;

    /**
     * Creates one notification for every project participant except the person who made the change.
     * Runs in its own transaction because it is called after the original transaction committed.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void handle(ProjectActivityEvent event) {
        projectRepository.findById(event.projectId()).ifPresentOrElse(project -> {
            String message = buildMessage(event);
            List<Notification> notifications = project.participants().stream()
                    .filter(u -> !Objects.equals(u.getId(), event.actorId()))
                    .map(u -> new Notification(u, message, event.projectId(), event.taskId()))
                    .toList();
            notificationRepository.saveAll(notifications);
        }, () -> log.debug("Project {} no longer exists, skipping {}", event.projectId(), event.type()));
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> latest(User user) {
        return notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(NotificationResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount(User user) {
        return notificationRepository.countByUserIdAndReadFalse(user.getId());
    }

    @Transactional
    public void markRead(User user, Long id) {
        Notification n = notificationRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new NotFoundException("Notification not found"));
        n.setRead(true);
    }

    @Transactional
    public void markAllRead(User user) {
        notificationRepository.markAllRead(user.getId());
    }

    static String buildMessage(ProjectActivityEvent e) {
        String project = "\"" + e.projectName() + "\"";
        String task = "\"" + e.taskTitle() + "\"";
        return switch (e.type()) {
            case TASK_CREATED -> e.actorName() + " created task " + task + " in " + project;
            case TASK_UPDATED -> e.actorName() + " updated task " + task + " in " + project;
            case TASK_STATUS_CHANGED -> e.actorName() + " moved " + task + " to " + e.detail() + " in " + project;
            case TASK_DELETED -> e.actorName() + " deleted task " + task + " in " + project;
            case MEMBER_ADDED -> e.actorName() + " added " + e.detail() + " to " + project;
        };
    }

    public record NotificationResponse(
            Long id, String message, Long projectId, Long taskId, boolean read, LocalDateTime createdAt) {

        static NotificationResponse from(Notification n) {
            return new NotificationResponse(
                    n.getId(), n.getMessage(), n.getProjectId(), n.getTaskId(), n.isRead(), n.getCreatedAt());
        }
    }
}
