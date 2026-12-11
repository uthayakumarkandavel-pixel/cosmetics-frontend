import { Injectable, computed, signal } from '@angular/core';
import { AuthResult, Customer } from '../models/commerce.models';

@Injectable({ providedIn: 'root' })
export class AuthStateService {
  private readonly session = signal<AuthResult | null>(null);
  private readonly version = signal(0);

  readonly token = computed(() => this.session()?.accessToken ?? null);
  readonly customer = computed(() => this.session()?.user ?? null);
  readonly sessionVersion = this.version.asReadonly();
  readonly isAuthenticated = computed(() => this.token() !== null);

  constructor() {
    try {
      sessionStorage.removeItem('velora_access_token');
      sessionStorage.removeItem('velora_customer');
    } catch {
      // Authentication does not rely on browser storage.
    }
  }

  setSession(result: AuthResult): void {
    if (this.customer()?.id !== result.user.id) this.version.update((value) => value + 1);
    this.session.set(result);
  }

  startSession(result: AuthResult): void {
    this.version.update((value) => value + 1);
    this.session.set(result);
  }

  updateCustomer(user: Customer): void {
    this.session.update((session) => session?.user.id === user.id ? { ...session, user } : session);
  }

  clearSession(): void {
    if (this.session()) this.version.update((value) => value + 1);
    this.session.set(null);
  }
}
