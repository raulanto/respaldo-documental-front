import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { AuthStore } from '../store/auth.store';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      switch (err.status) {
        case 401: {
          // Los endpoints de auth manejan su propio error; el refreshInterceptor
          // ya intentó renovar el token si era una ruta privada. Si llegamos aquí
          // con 401 en una ruta privada, la sesión ya fue limpiada por auth.refresh().
          const isAuthEndpoint =
            req.url.includes('/Auth/login') || 
            req.url.includes('/Auth/refresh') ||
            req.url.includes('/Auth/actualizar-password');
          if (!isAuthEndpoint) auth.forceLogout();
          break;
        }
        case 403:
          console.warn('[errorInterceptor] 403 Forbidden:', req.url);
          break;
        case 0:
          console.error('[errorInterceptor] Sin conexión con el servidor');
          break;
      }
      return throwError(() => err);
    })
  );
};
