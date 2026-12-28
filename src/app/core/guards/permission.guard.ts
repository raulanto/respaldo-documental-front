import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '../store/auth.store';

export const permissionGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  if (!isBrowser) return true;
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
  }

  const permission = route.data['permission'];
  if (typeof permission === 'string' && auth.hasPermission(permission)) return true;
  if (
    Array.isArray(permission) &&
    permission.some((p) => typeof p === 'string' && auth.hasPermission(p))
  ) {
    return true;
  }

  return router.createUrlTree(['/dashboard'], { queryParams: { reason: 'forbidden' } });
};
