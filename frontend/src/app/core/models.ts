export interface UserSummary {
  id: number;
  email: string;
  fullName: string;
}

export interface AuthResponse {
  token: string;
  user: UserSummary;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  owner: UserSummary;
  members: UserSummary[];
  createdAt: string;
}

export interface ProjectStats {
  todo: number;
  inProgress: number;
  done: number;
  total: number;
}

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Task {
  id: number;
  projectId: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRequest {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
}

export interface AppNotification {
  id: number;
  message: string;
  projectId: number | null;
  taskId: number | null;
  read: boolean;
  createdAt: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatReply {
  reply: string;
}
