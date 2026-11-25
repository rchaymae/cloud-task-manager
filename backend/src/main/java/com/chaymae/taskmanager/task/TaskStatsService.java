package com.chaymae.taskmanager.task;

import com.chaymae.taskmanager.project.ProjectDtos.ProjectStats;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Task counts per project. The dashboard asks for these often, so they are cached in Redis
 * and evicted whenever a task in the project changes.
 */
@Service
@RequiredArgsConstructor
public class TaskStatsService {

    public static final String CACHE = "projectStats";

    private final TaskRepository taskRepository;

    @Cacheable(cacheNames = CACHE, key = "#projectId")
    @Transactional(readOnly = true)
    public ProjectStats stats(Long projectId) {
        long todo = 0, inProgress = 0, done = 0;
        for (TaskRepository.StatusCount c : taskRepository.countByStatus(projectId)) {
            switch (c.getStatus()) {
                case TODO -> todo = c.getTotal();
                case IN_PROGRESS -> inProgress = c.getTotal();
                case DONE -> done = c.getTotal();
            }
        }
        return new ProjectStats(todo, inProgress, done, todo + inProgress + done);
    }

    @CacheEvict(cacheNames = CACHE, key = "#projectId")
    public void evict(Long projectId) {
        // annotation does the work
    }
}
