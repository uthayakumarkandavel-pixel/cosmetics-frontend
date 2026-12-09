import { Injectable } from '@angular/core';

const SESSION_KEY = 'velora_cart_session';

@Injectable({ providedIn: 'root' })
export class GuestSessionService {
  get key(): string {
    try {
      const existing = sessionStorage.getItem(SESSION_KEY);
      if (existing) return existing;
      const generated = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, generated);
      return generated;
    } catch {
      return crypto.randomUUID();
    }
  }
}
