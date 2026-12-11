import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let notifications: NotificationService;

  beforeEach(() => {
    vi.useFakeTimers();
    notifications = new NotificationService();
  });

  afterEach(() => vi.useRealTimers());

  it('suppresses duplicate messages briefly and dismisses notifications', () => {
    notifications.error('The request failed.');
    const firstId = notifications.current()?.id;

    notifications.error('The request failed.');
    expect(notifications.current()?.id).toBe(firstId);

    vi.advanceTimersByTime(2001);
    notifications.error('The request failed.');
    expect(notifications.current()?.id).not.toBe(firstId);

    vi.advanceTimersByTime(6000);
    expect(notifications.current()).toBeNull();
  });
});
