import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Project } from '../core/models';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [
    DatePipe, ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule,
    MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule,
  ],
  template: `
    <div class="page">
      <div class="heading">
        <div>
          <h1>Projects</h1>
          <p class="muted">Projects you own or were invited to.</p>
        </div>
        <button mat-flat-button color="primary" (click)="showForm.set(!showForm())">
          <mat-icon>add</mat-icon> New project
        </button>
      </div>

      @if (showForm()) {
        <mat-card class="create-card">
          <form [formGroup]="form" (ngSubmit)="create()">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Project name</mat-label>
              <input matInput formControlName="name" maxlength="120" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Description (optional)</mat-label>
              <textarea matInput formControlName="description" rows="2" maxlength="1000"></textarea>
            </mat-form-field>
            @if (error()) {
              <p class="error-text">{{ error() }}</p>
            }
            <div class="actions">
              <button mat-button type="button" (click)="showForm.set(false)">Cancel</button>
              <button mat-flat-button color="primary" [disabled]="form.invalid || saving()">Create</button>
            </div>
          </form>
        </mat-card>
      }

      @if (loading()) {
        <div class="center"><mat-spinner diameter="40" /></div>
      } @else {
        <div class="grid">
          @for (p of projects(); track p.id) {
            <mat-card class="project-card" [routerLink]="['/projects', p.id]">
              <mat-card-header>
                <mat-card-title>{{ p.name }}</mat-card-title>
                <mat-card-subtitle>
                  {{ p.owner.id === auth.user()?.id ? 'Owner' : 'Shared by ' + p.owner.fullName }}
                </mat-card-subtitle>
              </mat-card-header>
              <mat-card-content>
                <p class="description">{{ p.description || 'No description' }}</p>
              </mat-card-content>
              <mat-card-footer class="footer">
                <span><mat-icon inline>group</mat-icon> {{ p.members.length + 1 }}</span>
                <span>{{ p.createdAt | date: 'mediumDate' }}</span>
              </mat-card-footer>
            </mat-card>
          } @empty {
            <div class="empty">
              <mat-icon>folder_open</mat-icon>
              <p>No projects yet. Create your first one to get started.</p>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px; }
    h1 { margin: 0; font-weight: 500; }
    .heading p { margin: 4px 0 0; }
    .create-card { padding: 16px; margin-bottom: 24px; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
    .project-card { cursor: pointer; transition: box-shadow .2s, transform .2s; }
    .project-card:hover { transform: translateY(-2px); box-shadow: 0 6px 18px rgba(0,0,0,.08); }
    .description { color: #4a4f63; min-height: 40px; margin-top: 12px; }
    .footer { display: flex; justify-content: space-between; padding: 0 16px 12px; font-size: 13px; color: #6b7086; }
    .center { display: flex; justify-content: center; padding: 48px; }
    .empty { grid-column: 1 / -1; text-align: center; padding: 48px; color: #6b7086; }
    .empty mat-icon { font-size: 48px; width: 48px; height: 48px; }
  `,
})
export class ProjectsComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly projects = signal<Project[]>([]);
  readonly loading = signal(true);
  readonly showForm = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    description: [''],
  });

  ngOnInit(): void {
    this.api.projects().subscribe({
      next: (list) => {
        this.projects.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  create(): void {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.error.set(null);
    const { name, description } = this.form.getRawValue();
    this.api.createProject(name, description || null).subscribe({
      next: (project) => {
        this.projects.update((list) => [project, ...list]);
        this.form.reset();
        this.showForm.set(false);
        this.saving.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.saving.set(false);
      },
    });
  }
}
