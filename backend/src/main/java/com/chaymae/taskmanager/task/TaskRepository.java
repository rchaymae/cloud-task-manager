package com.chaymae.taskmanager.task;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {

    List<Task> findByProjectIdOrderByCreatedAtDesc(Long projectId);

    List<Task> findByProjectIdAndStatusOrderByCreatedAtDesc(Long projectId, TaskStatus status);

    @Query("select t.status as status, count(t) as total from Task t where t.project.id = :projectId group by t.status")
    List<StatusCount> countByStatus(@Param("projectId") Long projectId);

    interface StatusCount {
        TaskStatus getStatus();

        long getTotal();
    }
}
