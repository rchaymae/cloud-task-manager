package com.chaymae.taskmanager.project;

import com.chaymae.taskmanager.common.BadRequestException;
import com.chaymae.taskmanager.common.ForbiddenException;
import com.chaymae.taskmanager.common.NotFoundException;
import com.chaymae.taskmanager.event.ActivityType;
import com.chaymae.taskmanager.event.ProjectActivityEvent;
import com.chaymae.taskmanager.project.ProjectDtos.ProjectRequest;
import com.chaymae.taskmanager.project.ProjectDtos.ProjectResponse;
import com.chaymae.taskmanager.task.TaskStatsService;
import com.chaymae.taskmanager.user.User;
import com.chaymae.taskmanager.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final TaskStatsService statsService;
    private final ApplicationEventPublisher events;

    @Transactional(readOnly = true)
    public List<ProjectResponse> list(User user) {
        return projectRepository.findAllAccessibleBy(user.getId()).stream()
                .map(ProjectResponse::from)
                .toList();
    }

    @Transactional
    public ProjectResponse create(User user, ProjectRequest request) {
        Project project = new Project();
        project.setName(request.name().trim());
        project.setDescription(request.description());
        project.setOwner(user);
        return ProjectResponse.from(projectRepository.save(project));
    }

    @Transactional(readOnly = true)
    public ProjectResponse get(User user, Long projectId) {
        return ProjectResponse.from(requireAccess(user, projectId));
    }

    @Transactional
    public ProjectResponse update(User user, Long projectId, ProjectRequest request) {
        Project project = requireOwner(user, projectId);
        project.setName(request.name().trim());
        project.setDescription(request.description());
        return ProjectResponse.from(project);
    }

    @Transactional
    public void delete(User user, Long projectId) {
        Project project = requireOwner(user, projectId);
        projectRepository.delete(project);
        statsService.evict(projectId);
    }

    @Transactional
    public ProjectResponse addMember(User user, Long projectId, String email) {
        Project project = requireOwner(user, projectId);
        User member = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new NotFoundException("No user with this email. Ask them to register first."));
        if (project.hasAccess(member)) {
            throw new BadRequestException(member.getFullName() + " is already in this project");
        }
        project.getMembers().add(member);
        events.publishEvent(new ProjectActivityEvent(
                ActivityType.MEMBER_ADDED, project.getId(), project.getName(), null, null,
                user.getId(), user.getFullName(), member.getFullName()));
        return ProjectResponse.from(project);
    }

    @Transactional
    public ProjectResponse removeMember(User user, Long projectId, Long memberId) {
        Project project = requireOwner(user, projectId);
        project.getMembers().removeIf(m -> Objects.equals(m.getId(), memberId));
        return ProjectResponse.from(project);
    }

    /** Loads a project the user owns or is a member of. */
    @Transactional(readOnly = true)
    public Project requireAccess(User user, Long projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new NotFoundException("Project not found"));
        if (!project.hasAccess(user)) {
            // Same message as "not found" so we don't reveal which project ids exist.
            throw new NotFoundException("Project not found");
        }
        return project;
    }

    private Project requireOwner(User user, Long projectId) {
        Project project = requireAccess(user, projectId);
        if (!project.isOwner(user)) {
            throw new ForbiddenException("Only the project owner can do this");
        }
        return project;
    }
}
