package com.chaymae.taskmanager.project;

import com.chaymae.taskmanager.project.ProjectDtos.AddMemberRequest;
import com.chaymae.taskmanager.project.ProjectDtos.ProjectRequest;
import com.chaymae.taskmanager.project.ProjectDtos.ProjectResponse;
import com.chaymae.taskmanager.project.ProjectDtos.ProjectStats;
import com.chaymae.taskmanager.security.CurrentUserService;
import com.chaymae.taskmanager.task.TaskStatsService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
public class ProjectController {

    private final ProjectService projectService;
    private final TaskStatsService statsService;
    private final CurrentUserService currentUser;

    @GetMapping
    public List<ProjectResponse> list() {
        return projectService.list(currentUser.get());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectResponse create(@Valid @RequestBody ProjectRequest request) {
        return projectService.create(currentUser.get(), request);
    }

    @GetMapping("/{id}")
    public ProjectResponse get(@PathVariable Long id) {
        return projectService.get(currentUser.get(), id);
    }

    @PutMapping("/{id}")
    public ProjectResponse update(@PathVariable Long id, @Valid @RequestBody ProjectRequest request) {
        return projectService.update(currentUser.get(), id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        projectService.delete(currentUser.get(), id);
    }

    @PostMapping("/{id}/members")
    public ProjectResponse addMember(@PathVariable Long id, @Valid @RequestBody AddMemberRequest request) {
        return projectService.addMember(currentUser.get(), id, request.email());
    }

    @DeleteMapping("/{id}/members/{userId}")
    public ProjectResponse removeMember(@PathVariable Long id, @PathVariable Long userId) {
        return projectService.removeMember(currentUser.get(), id, userId);
    }

    @GetMapping("/{id}/stats")
    public ProjectStats stats(@PathVariable Long id) {
        projectService.requireAccess(currentUser.get(), id);
        return statsService.stats(id);
    }
}
