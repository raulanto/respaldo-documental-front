import { Injectable, signal, computed, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
	ApiResponse,
	AuthResponse,
	LoginRequest,
	RegisterRequest,
	UserProfile,
	UserSummary,
} from '@core/models/auth.model';
import { resolveMediaUrl } from '@core/utils/media-url';

function resolveProfilePhoto<T extends { fotoPerfilUrl: string | null }>(value: T): T {
	return value.fotoPerfilUrl ? { ...value, fotoPerfilUrl: resolveMediaUrl(value.fotoPerfilUrl) } : value;
}

const RT_KEY = 'pui_rt';

@Injectable({ providedIn: 'root' })
export class AuthStore {
	private readonly http = inject(HttpClient);
	private readonly router = inject(Router);
	private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
	private readonly base = environment.NG_APP_URL_AUTH;

	private readonly _accessToken = signal<string | null>(null);
	private readonly _refreshToken = signal<string | null>(
		this.isBrowser ? localStorage.getItem(RT_KEY) : null,
	);
	private readonly _user = signal<UserProfile | null>(null);
	private readonly _loading = signal<boolean>(false);

	readonly accessToken = this._accessToken.asReadonly();
	readonly user = this._user.asReadonly();
	readonly loading = this._loading.asReadonly();
	readonly isAuthenticated = computed(() => !!this._accessToken() && !!this._user());
	readonly isAuth = this.isAuthenticated;
	readonly roles = computed(() => this._user()?.roles?.map((r) => r.toLowerCase()) ?? []);
	readonly permissions = computed(
		() => this._user()?.permisos?.map((permission) => permission.toLowerCase()) ?? [],
	);
	readonly token = this.accessToken;

	hasPermission(permission: string): boolean {
		return this.permissions().includes(permission.toLowerCase());
	}

	async getUsers(): Promise<UserSummary[]> {
		const response = await firstValueFrom(
			this.http.get<ApiResponse<UserSummary[]>>(`${this.base}/Auth/usuarios`),
		);
		if (!response.success || !response.data) {
			throw new Error(response.message ?? 'No se pudo cargar la lista de usuarios');
		}
		return response.data.map(resolveProfilePhoto);
	}

	async registerUser(request: RegisterRequest): Promise<void> {
		const response = await firstValueFrom(
			this.http.post<ApiResponse<AuthResponse>>(`${this.base}/Auth/register`, request),
		);
		if (!response.success || !response.data) {
			throw new Error(response.message ?? 'No se pudo crear el usuario');
		}
	}

	async login(credentials: LoginRequest, returnUrl?: string): Promise<void> {
		this._loading.set(true);
		try {
			const res = await firstValueFrom(
				this.http.post<ApiResponse<AuthResponse>>(`${this.base}/Auth/login`, credentials),
			);
			if (!res.success || !res.data) throw new Error(res.message ?? 'Error en login');
			this._setTokens(res.data);
			const roles = res.data.profile?.roles?.map((r) => r.toLowerCase()) ?? [];
			if (
				roles.includes('admin') ||
				roles.includes('personal') ||
				roles.includes('invitado') ||
                roles.includes('supervisor') ||
                roles.includes('usuario')
			) {
				const destination = returnUrl?.startsWith('/') ? returnUrl : '/dashboard';
				this.router.navigateByUrl(destination);
			} else {
				this.clearSession();
				this.router.navigate(['/'], { queryParams: { reason: 'forbidden' } });
			}
		} finally {
			this._loading.set(false);
		}
	}

	async refresh(): Promise<string | null> {
		const refreshToken = this._refreshToken();
		if (!refreshToken) return null;
		try {
			const res = await firstValueFrom(
				this.http.post<ApiResponse<AuthResponse>>(`${this.base}/Auth/refresh`, {
					refreshToken,
				}),
			);
			if (!res.success || !res.data?.token) throw new Error('Refresh inválido');
			this._setTokens(res.data);
			return res.data.token;
		} catch {
			this.clearSession();
			return null;
		}
	}

	async updatePassword(currentPassword: string, newPassword: string): Promise<void> {
		const response = await firstValueFrom(
			this.http.put<ApiResponse<unknown> | null>(`${this.base}/Auth/actualizar-password`, {
				currentPassword,
				newPassword,
			}),
		);
		// Un 200 sin cuerpo (body null) significa éxito sin envoltorio, no un
		// fallo; solo lanzamos si el backend marca explícitamente `success: false`.
		if (response?.success === false) {
			throw new Error(response.message ?? 'No se pudo actualizar la contraseña');
		}
	}

	/** Refleja en memoria un nombre de usuario cambiado desde la administración de usuarios. */
	async refreshProfileName(nombreUsuario: string): Promise<void> {
		const current = this._user();
		if (current) this._user.set({ ...current, nombreUsuario });
	}

	/** `PUT /Auth/nombre-usuario`: cambia el nombre del propio usuario y actualiza el perfil en memoria. */
	async updateUsername(nombreUsuario: string): Promise<void> {
		const response = await firstValueFrom(
			this.http.put<ApiResponse<UserProfile>>(`${this.base}/Auth/nombre-usuario`, { nombreUsuario }),
		);
		if (!response?.success) {
			throw new Error(response?.message ?? 'No se pudo cambiar el nombre de usuario.');
		}
		const current = this._user();
		if (current) {
			this._user.set(
				response.data ? { ...current, ...resolveProfilePhoto(response.data) } : { ...current, nombreUsuario },
			);
		}
	}

	/** `PUT`/`DELETE /Auth/foto-perfil`: sube o quita la foto de perfil propia y actualiza el perfil en memoria. */
	async updateProfilePhoto(file: File): Promise<void> {
		const formData = new FormData();
		formData.append('file', file);
		const response = await firstValueFrom(
			this.http.put<ApiResponse<UserProfile>>(`${this.base}/Auth/foto-perfil`, formData),
		);
		if (!response?.success) {
			throw new Error(response?.message ?? 'No se pudo actualizar la foto de perfil.');
		}
		const current = this._user();
		if (current && response.data) {
			this._user.set({ ...current, ...resolveProfilePhoto(response.data) });
		}
	}

	async deleteProfilePhoto(): Promise<void> {
		const response = await firstValueFrom(
			this.http.delete<ApiResponse<UserProfile>>(`${this.base}/Auth/foto-perfil`),
		);
		if (!response?.success) {
			throw new Error(response?.message ?? 'No se pudo quitar la foto de perfil.');
		}
		const current = this._user();
		if (current) {
			this._user.set({ ...current, fotoPerfilUrl: response.data?.fotoPerfilUrl ?? null });
		}
	}

	async logout(): Promise<void> {
		try {
			await firstValueFrom(
				this.http.post(`${this.base}/Auth/logout`, { refreshToken: this._refreshToken() }),
			);
		} finally {
			this.clearSession();
			this.router.navigate(['/']);
		}
	}

	clearSession(): void {
		this._accessToken.set(null);
		this._refreshToken.set(null);
		if (this.isBrowser) localStorage.removeItem(RT_KEY);
		this._user.set(null);
	}

	forceLogout(): void {
		this.clearSession();
		this.router.navigate(['/'], { queryParams: { reason: 'session-expired' } });
	}

	private _setTokens(data: AuthResponse): void {
		this._accessToken.set(data.token);
		this._user.set(data.profile ? resolveProfilePhoto(data.profile) : null);
		if (data.refreshToken) {
			this._refreshToken.set(data.refreshToken);
			if (this.isBrowser) localStorage.setItem(RT_KEY, data.refreshToken);
		}
	}
}
