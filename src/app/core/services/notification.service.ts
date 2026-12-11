import { Injectable, signal } from '@angular/core';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface NotificationMessage {
  id: number;
  type: NotificationType;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly notificationSignal = signal<NotificationMessage | null>(null);
  private nextId = 0;
  private lastMessage = '';
  private lastShownAt = 0;
  private dismissTimer: ReturnType<typeof setTimeout> | undefined;

  readonly current = this.notificationSignal.asReadonly();

  success(message: string): void {
    this.show('success', message);
  }
  error(message: string): void {
    this.show('error', message);
  }
  warning(message: string): void {
    this.show('warning', message);
  }
  info(message: string): void {
    this.show('info', message);
  }

  dismiss(): void {
    if (this.dismissTimer) clearTimeout(this.dismissTimer);
    this.dismissTimer = undefined;
    this.notificationSignal.set(null);
  }

  private show(type: NotificationType, message: string): void {
    const now = Date.now();
    if (message === this.lastMessage && now - this.lastShownAt < 2000) return;

    this.lastMessage = message;
    this.lastShownAt = now;
    if (this.dismissTimer) clearTimeout(this.dismissTimer);
    const id = ++this.nextId;
    this.notificationSignal.set({ id, type, message });
    this.dismissTimer = setTimeout(
      () => {
        if (this.notificationSignal()?.id === id) this.dismiss();
      },
      type === 'error' ? 6000 : 4000,
    );
  }
}
