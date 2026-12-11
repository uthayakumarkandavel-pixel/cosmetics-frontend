import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiErrorService } from '../services/api-error.service';
import { AuthService } from '../services/auth.service';
import { AuthStateService } from '../services/auth-state.service';
import { GuestSessionService } from '../services/guest-session.service';
import { NotificationService } from '../services/notification.service';

export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(`${API_BASE_URL}/`)) return next(request);

  const auth = inject(AuthStateService);
  const sessions = inject(AuthService);
  const errors = inject(ApiErrorService);
  const notifications = inject(NotificationService);
  const guestSession = inject(GuestSessionService);
  const token = auth.token();
  const version = auth.sessionVersion();
  const guestHeader = { 'x-session-key': guestSession.key };
  const isAuthForm =
    request.url === `${API_BASE_URL}/auth/login` ||
    request.url === `${API_BASE_URL}/auth/register`;
  const send = (accessToken: string | null) =>
    next(request.clone({
      setHeaders: accessToken && !isAuthForm
        ? { ...guestHeader, Authorization: `Bearer ${accessToken}` }
        : guestHeader,
    }));

  return send(token).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 ||
          !token || isAuthForm || auth.sessionVersion() !== version) {
        return throwError(() => error);
      }
      const recovery = auth.token() === token ? sessions.refresh() : of(null);
      return recovery.pipe(switchMap(() => {
        const renewed = auth.token();
        return renewed && renewed !== token && auth.sessionVersion() === version
          ? send(renewed)
          : throwError(() => error);
      }));
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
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
