import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ApiService, errorMessage } from '../core/api.service';
import { ChatTurn } from '../core/models';

interface ChatMessage extends ChatTurn {
  error?: boolean;
}

/** Floating chat button + panel. The assistant (Claude, on the backend) answers questions about your projects. */
@Component({
  selector: 'app-chat-widget',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    @if (open()) {
      <section class="panel" role="dialog" aria-label="Project assistant">
        <header>
          <mat-icon>smart_toy</mat-icon>
          <span class="title">Project assistant</span>
          <span class="spacer"></span>
          <button mat-icon-button aria-label="Close assistant" (click)="open.set(false)">
            <mat-icon>close</mat-icon>
          </button>
        </header>

        <div class="messages" #scroller>
          @if (messages().length === 0) {
            <div class="intro">
              <p>Hi! Ask me about your projects and tasks.</p>
              @for (s of suggestions; track s) {
                <button mat-stroked-button class="suggestion" (click)="send(s)">{{ s }}</button>
              }
            </div>
          }
          @for (m of messages(); track $index) {
            <div class="bubble" [class.user]="m.role === 'user'" [class.error]="m.error">{{ m.text }}</div>
          }
          @if (loading()) {
            <div class="bubble thinking"><mat-spinner diameter="18" /> Looking at your projects…</div>
          }
        </div>

        <form class="composer" (ngSubmit)="send(draft())">
          <input name="draft" placeholder="Ask about a project…" autocomplete="off" maxlength="2000"
                 [ngModel]="draft()" (ngModelChange)="draft.set($event)" [disabled]="loading()" />
          <button mat-icon-button color="primary" type="submit" aria-label="Send"
                  [disabled]="loading() || !draft().trim()">
            <mat-icon>send</mat-icon>
          </button>
        </form>
      </section>
    }

    <button mat-fab color="primary" class="fab" (click)="open.set(!open())"
            [attr.aria-label]="open() ? 'Close assistant' : 'Open assistant'">
      <mat-icon>{{ open() ? 'close' : 'chat' }}</mat-icon>
    </button>
  `,
  styles: `
    :host { position: fixed; right: 24px; bottom: 24px; z-index: 20; display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
    .panel {
      width: 360px; max-width: calc(100vw - 48px); height: 480px; max-height: calc(100vh - 140px);
      display: flex; flex-direction: column; background: #fff; border-radius: 16px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, .18); overflow: hidden;
    }
    header { display: flex; align-items: center; gap: 8px; padding: 4px 4px 4px 16px; background: #d81b60; color: #fff; }
    header button { color: #fff; }
    .title { font-weight: 500; }
    .spacer { flex: 1; }
    .messages { flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 8px; background: #f7f7fa; }
    .intro p { margin: 4px 0 10px; color: #4a4f63; }
    .suggestion { display: block; width: 100%; margin-bottom: 6px; text-align: left; white-space: normal; height: auto; line-height: 1.3; padding: 8px 12px; }
    .bubble {
      max-width: 85%; padding: 8px 12px; border-radius: 12px; background: #fff; color: #1f2333;
      box-shadow: 0 1px 2px rgba(0, 0, 0, .08); white-space: pre-wrap; font-size: 14px; line-height: 1.4;
      align-self: flex-start;
    }
    .bubble.user { align-self: flex-end; background: #d81b60; color: #fff; }
    .bubble.error { background: #fde4e4; color: #c62828; }
    .bubble.thinking { display: flex; align-items: center; gap: 8px; color: #6b7086; }
    .composer { display: flex; align-items: center; gap: 4px; padding: 8px; border-top: 1px solid #e3e5ec; }
    .composer input { flex: 1; border: none; outline: none; font: inherit; font-size: 14px; padding: 8px; }
  `,
})
export class ChatWidgetComponent {
  private readonly api = inject(ApiService);
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  readonly open = signal(false);
  readonly loading = signal(false);
  readonly draft = signal('');
  readonly messages = signal<ChatMessage[]>([]);

  readonly suggestions = [
    'Which projects do I have?',
    'Give me the statistics of my projects',
    'Which tasks are overdue?',
  ];

  send(text: string): void {
    const message = text.trim();
    if (!message || this.loading()) {
      return;
    }
    // Earlier successful turns give the assistant context; failed answers are left out.
    const history: ChatTurn[] = this.messages()
      .filter((m) => !m.error)
      .map(({ role, text }) => ({ role, text }));

    this.messages.update((list) => [...list, { role: 'user', text: message }]);
    this.draft.set('');
    this.loading.set(true);
    this.scrollToBottom();

    this.api.chat(message, history).subscribe({
      next: (res) => this.reply({ role: 'assistant', text: res.reply }),
      error: (err) => this.reply({ role: 'assistant', text: errorMessage(err), error: true }),
    });
  }

  private reply(message: ChatMessage): void {
    this.loading.set(false);
    this.messages.update((list) => [...list, message]);
    this.scrollToBottom();
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.scroller()?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }
}
