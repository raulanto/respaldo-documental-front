import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, CanActivateChildFn, Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { AuthStore } from '../store/auth.store';

function resolveAuth() {
    return {
        auth: inject(AuthStore),
        router: inject(Router),
        isBrowser: isPlatformBrowser(inject(PLATFORM_ID)),
    };
}

/**
 * authGuard — Rutas privadas.
 * Si no hay sesión activa intenta rehidratarla vía /Auth/refresh antes de
 * redirigir al login, preservando la URL original en el query param returnUrl.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
    const { auth, router, isBrowser } = resolveAuth();
    if (!isBrowser) return true;
    if (auth.isAuthenticated()) return true;

    const token = await auth.refresh();
    if (token) return true;

    return router.createUrlTree(['/'], { queryParams: { returnUrl: state.url } });
};

export const authChildGuard: CanActivateChildFn = async (_childRoute, state) => {
    const { auth, router, isBrowser } = resolveAuth();
    if (!isBrowser) return true;
    if (auth.isAuthenticated()) return true;

    // Intenta rehidratar la sesión (p. ej. via cookie/refresh token)
    // antes de redirigir, igual que authGuard, para sobrevivir recargas de página.
    const token = await auth.refresh();
    if (token) return true;

    return router.createUrlTree(['/'], { queryParams: { returnUrl: state.url } });
};

/**
 * publicGuard — Ruta de login.
 * Si el usuario ya tiene sesión activa, lo redirige al módulo según su rol.
 */
export const publicGuard: CanActivateFn = () => {
    const { auth, router, isBrowser } = resolveAuth();
    if (!isBrowser) return true;
    if (!auth.isAuthenticated()) return true;

    const roles = auth.roles();
    if (roles.includes('admin') || roles.includes('cartera') || roles.includes('administrador')|| roles.includes('supervisor') || roles.includes('usuario')|| roles.includes('personal')) {
        return router.createUrlTree(['/admin']);
    }
    return true;
};

/**
 * adminGuard — Requiere rol admin, cartera o administrador.
 */
export const adminGuard: CanActivateFn = () => {
    const { auth, router, isBrowser } = resolveAuth();
    if (!isBrowser) return true;
    if (!auth.isAuthenticated()) return router.createUrlTree(['/']);

    const roles = auth.roles();
    if (roles.includes('admin') || roles.includes('cartera') || roles.includes('administrador')|| roles.includes('supervisor') || roles.includes('usuario')|| roles.includes('personal'))
        return true;
    return router.createUrlTree(['/'], { queryParams: { reason: 'forbidden' } });
};

/**
 * strictAdminGuard — Solo rol admin / administrador.
 */
export const strictAdminGuard: CanActivateFn = () => {
    const { auth, router, isBrowser } = resolveAuth();
    if (!isBrowser) return true;
    if (!auth.isAuthenticated()) return router.createUrlTree(['/']);

    const roles = auth.roles();
    if (roles.includes('admin') || roles.includes('administrador')|| roles.includes('supervisor') || roles.includes('usuario')|| roles.includes('personal')) return true;
    return router.createUrlTree(['/admin']);
};
