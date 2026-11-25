package com.chaymae.taskmanager.project;

import com.chaymae.taskmanager.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

@Entity
@Table(name = "projects")
@Getter
@Setter
@NoArgsConstructor
public class Project {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id")
    private User owner;

    @ManyToMany
    @JoinTable(
            name = "project_members",
            joinColumns = @JoinColumn(name = "project_id"),
            inverseJoinColumns = @JoinColumn(name = "user_id"))
    private Set<User> members = new HashSet<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public boolean isOwner(User user) {
        return Objects.equals(owner.getId(), user.getId());
    }

    public boolean hasAccess(User user) {
        return isOwner(user) || members.stream().anyMatch(m -> Objects.equals(m.getId(), user.getId()));
    }

    /** Owner + members: everyone who should hear about changes in this project. */
    public Set<User> participants() {
        Set<User> all = new HashSet<>(members);
        all.add(owner);
        return all;
    }
}
