export interface AdminApiResponse<T> {
    success: boolean;
    message: string | null;
    data: T | null;
    errors: string[] | null;
}

export type { Area, Cargo } from '@core/models/organization-catalog.model';

export interface ManagedUserRole {
    id: number;
    nombre: string | null;
    activo: boolean;
}

export interface ManagedUser {
    id: number;
    nombreUsuario: string | null;
    correo: string | null;
    activo: boolean;
    areaId: number | null;
    area: string | null;
    cargoId: number | null;
    cargo: string | null;
    roles: ManagedUserRole[] | null;
    permisos: string[] | null;
    fotoPerfilUrl: string | null;
}

export interface Role {
    id: number;
    nombre: string | null;
    descripcion: string | null;
    activo: boolean;
}

export interface Permission {
    id: number;
    nombre: string | null;
    descripcion: string | null;
}

export interface CreateManagedUserRequest {
    nombreUsuario: string;
    correo: string;
    password: string;
    areaId: number | null;
    cargoId: number | null;
}

export interface UpdateManagedUserRequest {
    nombreUsuario: string;
    correo: string;
    activo: boolean;
    areaId: number | null;
    cargoId: number | null;
}

export interface UpdateUserOrganizationRequest {
    areaId: number | null;
    cargoId: number | null;
}

export interface CreateCatalogRequest {
    nombre: string;
    descripcion: string | null;
}

export interface UpdateCatalogRequest extends CreateCatalogRequest {
    activo: boolean;
}

export type CreateRoleRequest = CreateCatalogRequest;
export type UpdateRoleRequest = UpdateCatalogRequest;
