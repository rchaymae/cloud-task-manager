import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { ChatWidgetComponent } from './shared/chat-widget.component';
import { NotificationsMenuComponent } from './shared/notifications-menu.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, MatToolbarModule, MatButtonModule, MatIconModule, NotificationsMenuComponent, ChatWidgetComponent],
  template: `
    <mat-toolbar color="primary" class="toolbar">
      <a routerLink="/projects" class="brand">
        <mat-icon>task_alt</mat-icon>
        <span>Cloud Task Manager</span>
      </a>
      <span class="spacer"></span>
      @if (auth.isLoggedIn()) {
        <span class="user-name">{{ auth.user()?.fullName }}</span>
        <app-notifications-menu />
        <button mat-icon-button aria-label="Log out" title="Log out" (click)="auth.logout()">
          <mat-icon>logout</mat-icon>
        </button>
      }
    </mat-toolbar>
    <main>
      <router-outlet />
    </main>
    @if (auth.isLoggedIn()) {
      <app-chat-widget />
    }
  `,
  styles: `
    .toolbar { position: sticky; top: 0; z-index: 10; }
    .brand { display: flex; align-items: center; gap: 8px; color: inherit; text-decoration: none; font-weight: 500; }
    .spacer { flex: 1; }
    .user-name { font-size: 14px; margin-right: 8px; opacity: 0.9; }
    @media (max-width: 600px) { .user-name { display: none; } }
  `,
})
export class AppComponent {
  readonly auth = inject(AuthService);
}
