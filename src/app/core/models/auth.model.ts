// Payload del request POST /login
export interface LoginRequest {
	usernameOrEmail: string;
	password: string;
}

// Payload del request POST /register
export interface RegisterRequest {
	nombreUsuario: string;
	correo: string;
	password: string;
}

export interface UserSummary {
	id: number;
	nombreUsuario: string;
	fotoPerfilUrl: string | null;
}

export const ADMIN_MANAGEMENT_PERMISSIONS = {
	users: 'usuarios.editar',
	userRoles: 'usuarios.roles.editar',
	areas: 'areas.editar',
	roles: 'roles.editar',
} as const;

export const ADMIN_USER_PERMISSIONS = {
	create: ADMIN_MANAGEMENT_PERMISSIONS.users,
	edit: ADMIN_MANAGEMENT_PERMISSIONS.users,
	view: ADMIN_MANAGEMENT_PERMISSIONS.users,
} as const;

// Estructura de Respuesta Genérica (ApiResponse)
export interface ApiResponse<T> {
	success: boolean;
	message: string | null;
	data: T | null;
	errors: string[] | null;
	pagination: any | null;
	timestamp: string;
}

export interface AuthResponse {
	token: string | null;
	refreshToken: string | null;
	profile: UserProfile | null;
}

// Response de GET /auth/perfil
export interface UserProfile {
	id: number;
	nombreUsuario: string;
	correo: string;
	roles: string[];
	permisos: string[];
	areaId: number | null;
	area: string | null;
	cargoId: number | null;
	cargo: string | null;
	fotoPerfilUrl: string | null;
}

export interface JwtPayload {
	sub: string;
	nameid?: string;
	nombreUsuario?: string;
	unique_name?: string;
	name?: string;
	email?: string;
	emailaddress?: string;
	rol?: string;
	role?: string;
	'http://schemas.microsoft.com/ws/2008/06/identity/claims/emailaddress'?: string;
	'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'?: string;
	'http://schemas.microsoft.com/ws/2008/06/identity/claims/name'?: string;
	'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'?: string;
	iat: number;
	exp: number;
}
