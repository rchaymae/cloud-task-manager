package com.chaymae.taskmanager.project;

import com.chaymae.taskmanager.user.UserSummary;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

public final class ProjectDtos {

    private ProjectDtos() {
    }

    public record ProjectRequest(
            @NotBlank @Size(max = 120) String name,
            @Size(max = 1000) String description) {
    }

    public record AddMemberRequest(@NotBlank @Email String email) {
    }

    public record ProjectResponse(
            Long id,
            String name,
            String description,
            UserSummary owner,
            List<UserSummary> members,
            LocalDateTime createdAt) {

        public static ProjectResponse from(Project p) {
            return new ProjectResponse(
                    p.getId(),
                    p.getName(),
                    p.getDescription(),
                    UserSummary.from(p.getOwner()),
                    p.getMembers().stream()
                            .map(UserSummary::from)
                            .sorted(Comparator.comparing(UserSummary::fullName))
                            .toList(),
                    p.getCreatedAt());
        }
    }

    /** Task counts per status. Cached in Redis (see TaskStatsService). */
    public record ProjectStats(long todo, long inProgress, long done, long total) {
    }
}
