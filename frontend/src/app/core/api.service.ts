import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { AppNotification, ChatReply, ChatTurn, Project, ProjectStats, Task, TaskRequest, TaskStatus } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Projects
  projects(): Observable<Project[]> {
    return this.http.get<Project[]>('/api/projects');
  }

  project(id: number): Observable<Project> {
    return this.http.get<Project>(`/api/projects/${id}`);
  }

  createProject(name: string, description: string | null): Observable<Project> {
    return this.http.post<Project>('/api/projects', { name, description });
  }

  deleteProject(id: number): Observable<void> {
    return this.http.delete<void>(`/api/projects/${id}`);
  }

  addMember(projectId: number, email: string): Observable<Project> {
    return this.http.post<Project>(`/api/projects/${projectId}/members`, { email });
  }

  removeMember(projectId: number, userId: number): Observable<Project> {
    return this.http.delete<Project>(`/api/projects/${projectId}/members/${userId}`);
  }

  stats(projectId: number): Observable<ProjectStats> {
    return this.http.get<ProjectStats>(`/api/projects/${projectId}/stats`);
  }

  // Tasks
  tasks(projectId: number): Observable<Task[]> {
    return this.http.get<Task[]>(`/api/projects/${projectId}/tasks`);
  }

  createTask(projectId: number, task: TaskRequest): Observable<Task> {
    return this.http.post<Task>(`/api/projects/${projectId}/tasks`, task);
  }

  updateTask(id: number, task: TaskRequest): Observable<Task> {
    return this.http.put<Task>(`/api/tasks/${id}`, task);
  }

  changeStatus(id: number, status: TaskStatus): Observable<Task> {
    return this.http.patch<Task>(`/api/tasks/${id}/status`, { status });
  }

  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`/api/tasks/${id}`);
  }

  // Notifications
  notifications(): Observable<AppNotification[]> {
    return this.http.get<AppNotification[]>('/api/notifications');
  }

  unreadCount(): Observable<number> {
    return this.http.get<{ count: number }>('/api/notifications/unread-count').pipe(map((r) => r.count));
  }

  markAllRead(): Observable<void> {
    return this.http.post<void>('/api/notifications/read-all', {});
  }

  // Chat assistant
  chat(message: string, history: ChatTurn[]): Observable<ChatReply> {
    return this.http.post<ChatReply>('/api/chat', { message, history });
  }
}

/** Turns an API error (RFC 7807 problem detail) into a short message for the UI. */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { detail?: string; errors?: Record<string, string> } | null;
    if (body?.errors) {
      return Object.entries(body.errors)
        .map(([field, msg]) => `${field} ${msg}`)
        .join(', ');
    }
    if (body?.detail) {
      return body.detail;
    }
    if (err.status === 0) {
      return 'Cannot reach the server. Is the backend running?';
    }
  }
  return fallback;
}
