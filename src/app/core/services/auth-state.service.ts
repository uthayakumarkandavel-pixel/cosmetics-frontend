import { Injectable, computed, signal } from '@angular/core';
import { AuthResult, Customer } from '../models/commerce.models';

const TOKEN_KEY = 'velora_access_token';
const CUSTOMER_KEY = 'velora_customer';

@Injectable({ providedIn: 'root' })
export class AuthStateService {
  private readonly tokenSignal = signal(this.read(TOKEN_KEY));
  private readonly customerSignal = signal<Customer | null>(this.readCustomer());

  readonly token = this.tokenSignal.asReadonly();
  readonly customer = this.customerSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.token() !== null);

  setSession(result: AuthResult): void {
    this.tokenSignal.set(result.accessToken);
    this.customerSignal.set(result.user);
    try {
      sessionStorage.setItem(TOKEN_KEY, result.accessToken);
      sessionStorage.setItem(CUSTOMER_KEY, JSON.stringify(result.user));
    } catch {
      // Keep the session in memory when browser storage is unavailable.
    }
  }

  clearSession(): void {
    this.tokenSignal.set(null);
    this.customerSignal.set(null);
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(CUSTOMER_KEY);
    } catch {
      // The in-memory session is still cleared.
    }
  }

  private read(key: string): string | null {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private readCustomer(): Customer | null {
    const value = this.read(CUSTOMER_KEY);
    if (!value) return null;
    try {
      return JSON.parse(value) as Customer;
    } catch {
      return null;
    }
  }
}
