import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse, AuthResult } from '../models/commerce.models';
import { AuthStateService } from './auth-state.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly state = inject(AuthStateService);

  register(payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }): Observable<AuthResult> {
    return this.http.post<ApiResponse<AuthResult>>(`${API_BASE_URL}/auth/register`, payload).pipe(
      map((response) => response.data),
      tap((result) => this.state.setSession(result)),
    );
  }

  login(payload: { identifier: string; password: string }): Observable<AuthResult> {
    return this.http.post<ApiResponse<AuthResult>>(`${API_BASE_URL}/auth/login`, payload).pipe(
      map((response) => response.data),
      tap((result) => this.state.setSession(result)),
    );
  }

  logout(): void {
    this.state.clearSession();
  }
}
