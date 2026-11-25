import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router } from '@angular/router';
import { catchError, of, switchMap, timer } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AppNotification } from '../core/models';

/** Bell icon with unread badge. Polls the API every 20 seconds. */
@Component({
  selector: 'app-notifications-menu',
  standalone: true,
  imports: [DatePipe, MatBadgeModule, MatButtonModule, MatDividerModule, MatIconModule, MatMenuModule],
  template: `
    <button mat-icon-button [matMenuTriggerFor]="menu" (menuOpened)="load()" aria-label="Notifications">
      <mat-icon [matBadge]="unread() || null" matBadgeColor="warn" matBadgeSize="small" aria-hidden="false">
        notifications
      </mat-icon>
    </button>

    <mat-menu #menu="matMenu" xPosition="before" class="notif-menu">
      <div class="header" (click)="$event.stopPropagation()">
        <strong>Notifications</strong>
        @if (unread() > 0) {
          <button mat-button color="primary" (click)="markAllRead()">Mark all read</button>
        }
      </div>
      <mat-divider />
      @for (n of items(); track n.id) {
        <button mat-menu-item class="item" [class.unread]="!n.read" (click)="open(n)">
          <div class="message">{{ n.message }}</div>
          <div class="time">{{ n.createdAt | date: 'MMM d, HH:mm' }}</div>
        </button>
      } @empty {
        <div class="empty">You're all caught up.</div>
      }
    </mat-menu>
  `,
  styles: `
    .header { display: flex; align-items: center; justify-content: space-between; padding: 8px 16px; min-width: 300px; }
    .item { height: auto !important; line-height: 1.4 !important; padding: 10px 16px !important; white-space: normal; }
    .item.unread { background: #eef1ff; }
    .message { font-size: 14px; }
    .time { font-size: 12px; color: #6b7086; margin-top: 2px; }
    .empty { padding: 16px; color: #6b7086; font-size: 14px; }
  `,
})
export class NotificationsMenuComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly unread = signal(0);
  readonly items = signal<AppNotification[]>([]);

  ngOnInit(): void {
    timer(0, 20_000)
      .pipe(
        switchMap(() => this.api.unreadCount().pipe(catchError(() => of(0)))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((count) => this.unread.set(count));
  }

  load(): void {
    this.api.notifications().subscribe((list) => this.items.set(list));
  }

  markAllRead(): void {
    this.api.markAllRead().subscribe(() => {
      this.unread.set(0);
      this.items.update((list) => list.map((n) => ({ ...n, read: true })));
    });
  }

  open(n: AppNotification): void {
    if (n.projectId) {
      this.router.navigate(['/projects', n.projectId]);
    }
  }
}
