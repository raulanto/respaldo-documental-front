import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { AuthStore } from '../store/auth.store';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
	const token = inject(AuthStore).accessToken();

	const isAuthEndpoint = req.url.includes('/Auth/login') || req.url.includes('/Auth/refresh');

	if (!token || isAuthEndpoint) {
		return next(req);
	}

	return next(
		req.clone({
			setHeaders: { Authorization: `Bearer ${token}` },
		}),
	);
};
