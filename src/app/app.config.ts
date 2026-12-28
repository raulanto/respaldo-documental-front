import {
	ApplicationConfig,
	provideBrowserGlobalErrorListeners,
	provideZonelessChangeDetection,
	provideAppInitializer,
	inject,
	LOCALE_ID,
} from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEsMx from '@angular/common/locales/es-MX';
import { provideRouter, withComponentInputBinding } from '@angular/router';

registerLocaleData(localeEsMx, 'es-MX');
import { provideHttpClient, withInterceptors, withFetch } from '@angular/common/http';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { routes } from './app.routes';
import { provideZard } from '@/shared/core/provider/providezard';
import { authInterceptor } from '@/core/interceptors/auth.interceptor';
import { errorInterceptor } from '@/core/interceptors/error.interceptor';
import { refreshInterceptor } from '@/core/interceptors/refresh.interceptor';
import { AuthStore } from '@/core/store/auth.store';

export const appConfig: ApplicationConfig = {
	providers: [
		{ provide: LOCALE_ID, useValue: 'es-MX' },
		provideBrowserGlobalErrorListeners(),
		provideZonelessChangeDetection(),
		provideRouter(routes, withComponentInputBinding()),
		provideClientHydration(withEventReplay()),
		provideZard(),
		provideHttpClient(
			withFetch(),
			withInterceptors([
				authInterceptor, // 1° agrega Authorization: Bearer
				errorInterceptor, // 2° maneja 403, 0, y 401 post-refresh
				refreshInterceptor, // 3° intercepta 401, renueva token y reintenta (innermost en response)
			]),
		),
		// Rehidrata la sesión antes de que el router evalúe guards.
		// Si hay cookie de refresh válida, carga el access token en memoria.
		provideAppInitializer(() => {
			const auth = inject(AuthStore);
			return auth.refresh().catch(() => null);
		}),
	],
};
