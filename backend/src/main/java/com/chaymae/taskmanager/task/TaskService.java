package com.chaymae.taskmanager.task;

import com.chaymae.taskmanager.common.NotFoundException;
import com.chaymae.taskmanager.event.ActivityType;
import com.chaymae.taskmanager.event.ProjectActivityEvent;
import com.chaymae.taskmanager.project.Project;
import com.chaymae.taskmanager.project.ProjectService;
import com.chaymae.taskmanager.task.TaskDtos.TaskRequest;
import com.chaymae.taskmanager.task.TaskDtos.TaskResponse;
import com.chaymae.taskmanager.user.User;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskRepository taskRepository;
    private final ProjectService projectService;
    private final TaskStatsService statsService;
    private final ApplicationEventPublisher events;

    @Transactional(readOnly = true)
    public List<TaskResponse> list(User user, Long projectId, TaskStatus status) {
        projectService.requireAccess(user, projectId);
        List<Task> tasks = status == null
                ? taskRepository.findByProjectIdOrderByCreatedAtDesc(projectId)
                : taskRepository.findByProjectIdAndStatusOrderByCreatedAtDesc(projectId, status);
        return tasks.stream().map(TaskResponse::from).toList();
    }

    @Transactional
    public TaskResponse create(User user, Long projectId, TaskRequest request) {
        Project project = projectService.requireAccess(user, projectId);
        Task task = new Task();
        task.setProject(project);
        apply(task, request);
        task = taskRepository.save(task);
        statsService.evict(projectId);
        raise(ActivityType.TASK_CREATED, task, user, null);
        return TaskResponse.from(task);
    }

    @Transactional
    public TaskResponse update(User user, Long taskId, TaskRequest request) {
        Task task = requireTask(user, taskId);
        apply(task, request);
        taskRepository.flush(); // so the response carries the new updatedAt
        statsService.evict(task.getProject().getId());
        raise(ActivityType.TASK_UPDATED, task, user, null);
        return TaskResponse.from(task);
    }

    @Transactional
    public TaskResponse changeStatus(User user, Long taskId, TaskStatus status) {
        Task task = requireTask(user, taskId);
        if (task.getStatus() != status) {
            task.setStatus(status);
            taskRepository.flush(); // so the response carries the new updatedAt
            statsService.evict(task.getProject().getId());
            raise(ActivityType.TASK_STATUS_CHANGED, task, user, label(status));
        }
        return TaskResponse.from(task);
    }

    @Transactional
    public void delete(User user, Long taskId) {
        Task task = requireTask(user, taskId);
        raise(ActivityType.TASK_DELETED, task, user, null);
        taskRepository.delete(task);
        statsService.evict(task.getProject().getId());
    }

    private Task requireTask(User user, Long taskId) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new NotFoundException("Task not found"));
        if (!task.getProject().hasAccess(user)) {
            throw new NotFoundException("Task not found");
        }
        return task;
    }

    private static void apply(Task task, TaskRequest request) {
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setDueDate(request.dueDate());
        if (request.status() != null) {
            task.setStatus(request.status());
        }
        if (request.priority() != null) {
            task.setPriority(request.priority());
        }
    }

    private void raise(ActivityType type, Task task, User actor, String detail) {
        Project p = task.getProject();
        events.publishEvent(new ProjectActivityEvent(
                type, p.getId(), p.getName(), task.getId(), task.getTitle(),
                actor.getId(), actor.getFullName(), detail));
    }

    private static String label(TaskStatus status) {
        return switch (status) {
            case TODO -> "To do";
            case IN_PROGRESS -> "In progress";
            case DONE -> "Done";
        };
    }
}
