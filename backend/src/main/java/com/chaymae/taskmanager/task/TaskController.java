package com.chaymae.taskmanager.task;

import com.chaymae.taskmanager.security.CurrentUserService;
import com.chaymae.taskmanager.task.TaskDtos.StatusUpdateRequest;
import com.chaymae.taskmanager.task.TaskDtos.TaskRequest;
import com.chaymae.taskmanager.task.TaskDtos.TaskResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;
    private final CurrentUserService currentUser;

    @GetMapping("/projects/{projectId}/tasks")
    public List<TaskResponse> list(@PathVariable Long projectId,
                                   @RequestParam(required = false) TaskStatus status) {
        return taskService.list(currentUser.get(), projectId, status);
    }

    @PostMapping("/projects/{projectId}/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskResponse create(@PathVariable Long projectId, @Valid @RequestBody TaskRequest request) {
        return taskService.create(currentUser.get(), projectId, request);
    }

    @PutMapping("/tasks/{id}")
    public TaskResponse update(@PathVariable Long id, @Valid @RequestBody TaskRequest request) {
        return taskService.update(currentUser.get(), id, request);
    }

    @PatchMapping("/tasks/{id}/status")
    public TaskResponse changeStatus(@PathVariable Long id, @Valid @RequestBody StatusUpdateRequest request) {
        return taskService.changeStatus(currentUser.get(), id, request.status());
    }

    @DeleteMapping("/tasks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        taskService.delete(currentUser.get(), id);
    }
}
