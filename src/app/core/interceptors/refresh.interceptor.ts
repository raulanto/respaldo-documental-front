import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthStore } from '../store/auth.store';

// Promise compartida: evita N llamadas a /refresh cuando hay N requests simultáneas con 401
let refreshInFlight: Promise<string | null> | null = null;

export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const isAuthEndpoint = req.url.includes('/Auth/login') || req.url.includes('/Auth/refresh');
      // Evitar bucle infinito en requests ya reintentados
      const isRetried = req.headers.has('X-Auth-Retried');

      if (err.status !== 401 || isAuthEndpoint || isRetried) {
        return throwError(() => err);
      }

      refreshInFlight ??= auth.refresh().finally(() => { refreshInFlight = null; });

      return from(refreshInFlight).pipe(
        switchMap((newToken) => {
          if (!newToken) return throwError(() => err);
          const retried = req.clone({
            setHeaders: {
              Authorization: `Bearer ${newToken}`,
              'X-Auth-Retried': 'true',
            },

          });
          return next(retried);
        })
      );
    })
  );
};
