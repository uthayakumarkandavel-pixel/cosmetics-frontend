import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiErrorService } from '../services/api-error.service';
import { AuthStateService } from '../services/auth-state.service';
import { GuestSessionService } from '../services/guest-session.service';
import { NotificationService } from '../services/notification.service';

export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(`${API_BASE_URL}/`)) return next(request);

  const auth = inject(AuthStateService);
  const errors = inject(ApiErrorService);
  const notifications = inject(NotificationService);
  const guestSession = inject(GuestSessionService);
  const headers: Record<string, string> = { 'x-session-key': guestSession.key };
  const token = auth.token();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  return next(request.clone({ setHeaders: headers })).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        const isAuthForm =
          request.url === `${API_BASE_URL}/auth/login` ||
          request.url === `${API_BASE_URL}/auth/register`;
        if (error.status === 401 && token && auth.token() === token && !isAuthForm) {
          auth.clearSession();
        }
        const apiMessage = typeof error.error?.message === 'string' ? error.error.message : null;
        const message =
          apiMessage ??
          (error.status === 0
            ? 'Unable to reach the shop service. Check your connection and try again.'
            : 'The request could not be completed. Please try again.');
        errors.set(message);
        notifications.error(message);
      }
      return throwError(() => error);
    }),
  );
};
