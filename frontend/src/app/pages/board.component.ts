import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Project, ProjectStats, Task, TaskRequest, TaskStatus } from '../core/models';
import { TaskDialogComponent, TaskDialogData } from '../shared/task-dialog.component';

interface Column {
  status: TaskStatus;
  title: string;
  icon: string;
}

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [
    CdkDrag, CdkDropList, CdkDropListGroup, DatePipe, FormsModule, RouterLink,
    MatButtonModule, MatChipsModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatMenuModule, MatProgressBarModule, MatSnackBarModule,
  ],
  templateUrl: './board.component.html',
  styleUrl: './board.component.scss',
})
export class BoardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private projectId = 0;

  readonly columns: Column[] = [
    { status: 'TODO', title: 'To do', icon: 'radio_button_unchecked' },
    { status: 'IN_PROGRESS', title: 'In progress', icon: 'autorenew' },
    { status: 'DONE', title: 'Done', icon: 'check_circle' },
  ];

  readonly project = signal<Project | null>(null);
  readonly tasks = signal<Task[]>([]);
  readonly stats = signal<ProjectStats | null>(null);
  readonly memberEmail = signal('');

  readonly isOwner = computed(() => this.project()?.owner.id === this.auth.user()?.id);
  readonly progress = computed(() => {
    const s = this.stats();
    return s && s.total > 0 ? Math.round((s.done / s.total) * 100) : 0;
  });

  ngOnInit(): void {
    // Re-load when the id changes (e.g. clicking a notification while already on a board)
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.projectId = Number(params.get('id'));
      this.load();
    });
  }

  private load(): void {
    this.project.set(null);
    this.tasks.set([]);
    this.stats.set(null);
    this.api.project(this.projectId).subscribe({
      next: (p) => this.project.set(p),
      error: () => this.router.navigate(['/projects']),
    });
    this.api.tasks(this.projectId).subscribe((list) => this.tasks.set(list));
    this.refreshStats();
  }

  tasksIn(status: TaskStatus): Task[] {
    return this.tasks().filter((t) => t.status === status);
  }

  // --- tasks ---

  openCreate(status: TaskStatus): void {
    this.openDialog({ status }).subscribe((req) => {
      if (!req) return;
      this.api.createTask(this.projectId, req).subscribe({
        next: (task) => {
          this.tasks.update((list) => [task, ...list]);
          this.refreshStats();
        },
        error: (err) => this.toast(errorMessage(err)),
      });
    });
  }

  openEdit(task: Task): void {
    this.openDialog({ task }).subscribe((req) => {
      if (!req) return;
      this.api.updateTask(task.id, req).subscribe({
        next: (updated) => {
          this.replace(updated);
          this.refreshStats();
        },
        error: (err) => this.toast(errorMessage(err)),
      });
    });
  }

  remove(task: Task): void {
    if (!confirm(`Delete "${task.title}"?`)) return;
    this.api.deleteTask(task.id).subscribe({
      next: () => {
        this.tasks.update((list) => list.filter((t) => t.id !== task.id));
        this.refreshStats();
      },
      error: (err) => this.toast(errorMessage(err)),
    });
  }

  /** Drag & drop between columns = status change. Updated optimistically, reverted on error. */
  drop(event: CdkDragDrop<TaskStatus, TaskStatus, Task>): void {
    const task = event.item.data;
    const target = event.container.data;
    if (task.status === target) return;

    const previous = task.status;
    this.replace({ ...task, status: target });
    this.api.changeStatus(task.id, target).subscribe({
      next: (updated) => {
        this.replace(updated);
        this.refreshStats();
      },
      error: (err) => {
        this.replace({ ...task, status: previous });
        this.toast(errorMessage(err));
      },
    });
  }

  // --- members ---

  addMember(): void {
    const email = this.memberEmail().trim();
    if (!email) return;
    this.api.addMember(this.projectId, email).subscribe({
      next: (p) => {
        this.project.set(p);
        this.memberEmail.set('');
        this.toast('Member added');
      },
      error: (err) => this.toast(errorMessage(err)),
    });
  }

  removeMember(userId: number): void {
    this.api.removeMember(this.projectId, userId).subscribe({
      next: (p) => this.project.set(p),
      error: (err) => this.toast(errorMessage(err)),
    });
  }

  deleteProject(): void {
    const p = this.project();
    if (!p || !confirm(`Delete project "${p.name}" and all its tasks?`)) return;
    this.api.deleteProject(p.id).subscribe({
      next: () => this.router.navigate(['/projects']),
      error: (err) => this.toast(errorMessage(err)),
    });
  }

  // --- helpers ---

  isOverdue(task: Task): boolean {
    if (!task.dueDate || task.status === 'DONE') return false;
    return task.dueDate < new Date().toISOString().slice(0, 10);
  }

  private openDialog(data: TaskDialogData) {
    return this.dialog
      .open<TaskDialogComponent, TaskDialogData, TaskRequest>(TaskDialogComponent, { data })
      .afterClosed();
  }

  private replace(task: Task): void {
    this.tasks.update((list) => list.map((t) => (t.id === task.id ? task : t)));
  }

  private refreshStats(): void {
    this.api.stats(this.projectId).subscribe((s) => this.stats.set(s));
  }

  private toast(message: string): void {
    this.snack.open(message, 'OK', { duration: 4000 });
  }
}
