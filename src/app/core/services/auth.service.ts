import { Injectable, inject } from '@angular/core';
import { HttpBackend, HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  Observable,
  catchError,
  defer,
  finalize,
  firstValueFrom,
  map,
  of,
  shareReplay,
  tap,
  throwError,
} from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse, AuthResult } from '../models/commerce.models';
import { AuthStateService } from './auth-state.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  // Session requests must not retry themselves through the bearer interceptor.
  private readonly sessionHttp = new HttpClient(inject(HttpBackend));
  private readonly state = inject(AuthStateService);
  private refreshRequest?: Observable<AuthResult | null>;

  register(payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }): Observable<AuthResult> {
    return this.authenticate('register', payload);
  }

  login(payload: { identifier: string; password: string }): Observable<AuthResult> {
    return this.authenticate('login', payload);
  }

  restore(): Observable<AuthResult | null> {
    // Storefront browsing remains available if the API cannot restore a session on startup.
    return this.refresh().pipe(catchError(() => of(null)));
  }

  refresh(): Observable<AuthResult | null> {
    if (this.refreshRequest) return this.refreshRequest;
    const version = this.state.sessionVersion();
    const customerId = this.state.customer()?.id;
    this.refreshRequest = this.withCookieLock(() =>
      this.sessionHttp.post<ApiResponse<AuthResult>>(
        `${API_BASE_URL}/auth/refresh`,
        {},
        { withCredentials: true, timeout: 5000 },
      ),
    ).pipe(
      map(({ data }) => {
        if (this.state.sessionVersion() !== version) return null;
        if (customerId !== undefined && data.user.id !== customerId) {
          this.state.clearSession();
          return null;
        }
        this.state.setSession(data);
        return data;
      }),
      catchError((error: unknown) => {
        if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
          return throwError(() => error);
        }
        if (this.state.sessionVersion() === version) this.state.clearSession();
        return of(null);
      }),
      finalize(() => (this.refreshRequest = undefined)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshRequest;
  }

  logout(): Observable<void> {
    return this.withCookieLock(() =>
      this.sessionHttp.post<void>(`${API_BASE_URL}/auth/logout`, {}, {
        withCredentials: true,
        timeout: 5000,
        headers: this.state.token() ? { Authorization: `Bearer ${this.state.token()}` } : {},
      }).pipe(tap(() => this.state.clearSession())),
    );
  }

  private authenticate(endpoint: 'login' | 'register', payload: object): Observable<AuthResult> {
    return this.withCookieLock(() =>
      this.http
        .post<ApiResponse<AuthResult>>(`${API_BASE_URL}/auth/${endpoint}`, payload, {
          withCredentials: true,
          timeout: 10000,
        })
        .pipe(
          map((response) => response.data),
          tap((result) => this.state.startSession(result)),
        ),
    );
  }

  private withCookieLock<T>(operation: () => Observable<T>): Observable<T> {
    return defer(async (): Promise<T> => {
      // Tabs share the refresh cookie, so serialize cookie changes where Web Locks are available.
      if (!navigator.locks) return firstValueFrom(operation());
      return await navigator.locks.request(
        'velora-customer-session',
        { signal: AbortSignal.timeout(7000) },
        () => firstValueFrom(operation()),
      );
    });
  }
}
