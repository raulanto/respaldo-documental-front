import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { OrganizationCatalogApi } from '@core/services/organization-catalog.api';
import { resolveMediaUrl } from '@core/utils/media-url';
import {
    AdminApiResponse,
    CreateCatalogRequest,
    CreateManagedUserRequest,
    CreateRoleRequest,
    ManagedUser,
    Permission,
    Role,
    UpdateCatalogRequest,
    UpdateManagedUserRequest,
    UpdateRoleRequest,
    UpdateUserOrganizationRequest,
} from '../models/admin.models';
import type { Area, Cargo } from '@core/models/organization-catalog.model';

function getApiError(response: AdminApiResponse<unknown> | null, fallback: string): Error {
    const details = response?.errors?.filter(Boolean).join(' ');
    return new Error(details || response?.message || fallback);
}

function resolveManagedUserPhoto(user: ManagedUser): ManagedUser {
    return user.fotoPerfilUrl ? { ...user, fotoPerfilUrl: resolveMediaUrl(user.fotoPerfilUrl) } : user;
}

@Injectable({ providedIn: 'root' })
export class AdminUsersApi {
    private readonly http = inject(HttpClient);
    private readonly organizationCatalog = inject(OrganizationCatalogApi);
    private readonly base = environment.NG_APP_URL_AUTH;

    async listUsers(): Promise<ManagedUser[]> {
        const users = await this.getData(
            this.http.get<AdminApiResponse<ManagedUser[]>>(`${this.base}/usuarios`),
            'No se pudieron cargar los usuarios.',
        );
        return users.map(resolveManagedUserPhoto);
    }

    async createUser(request: CreateManagedUserRequest): Promise<ManagedUser> {
        const user = await this.getData(
            this.http.post<AdminApiResponse<ManagedUser>>(`${this.base}/usuarios`, request),
            'No se pudo crear el usuario.',
        );
        return resolveManagedUserPhoto(user);
    }

    async updateUser(id: number, request: UpdateManagedUserRequest): Promise<ManagedUser> {
        const user = await this.getData(
            this.http.put<AdminApiResponse<ManagedUser>>(`${this.base}/usuarios/${id}`, request),
            'No se pudo actualizar el usuario.',
        );
        return resolveManagedUserPhoto(user);
    }

    async deactivateUser(id: number): Promise<void> {
        await this.runCommand(
            this.http.delete<AdminApiResponse<unknown>>(`${this.base}/usuarios/${id}`),
            'No se pudo desactivar el usuario.',
        );
    }

    async resetPassword(id: number, password: string): Promise<void> {
        await this.runCommand(
            this.http.put<AdminApiResponse<unknown>>(`${this.base}/usuarios/${id}/password`, {
                password,
            }),
            'No se pudo restablecer la contraseña.',
        );
    }

    async updateUserOrganization(
        id: number,
        request: UpdateUserOrganizationRequest,
    ): Promise<void> {
        await this.runCommand(
            this.http.patch<AdminApiResponse<unknown>>(
                `${this.base}/Auth/usuarios/${id}/area-cargo`,
                request,
            ),
            'No se pudo actualizar el área y cargo del usuario.',
        );
    }

    async listAreas(): Promise<Area[]> {
        return this.organizationCatalog.listAreas();
    }

    async createArea(request: CreateCatalogRequest): Promise<Area> {
        return this.getData(
            this.http.post<AdminApiResponse<Area>>(`${this.base}/areas`, request),
            'No se pudo crear el área.',
        );
    }

    async updateArea(id: number, request: UpdateCatalogRequest): Promise<Area> {
        return this.getData(
            this.http.put<AdminApiResponse<Area>>(`${this.base}/areas/${id}`, request),
            'No se pudo actualizar el área.',
        );
    }

    async deactivateArea(id: number): Promise<void> {
        await this.runCommand(
            this.http.delete<AdminApiResponse<unknown>>(`${this.base}/areas/${id}`),
            'No se pudo desactivar el área.',
        );
    }

    async listCargos(areaId: number): Promise<Cargo[]> {
        return this.organizationCatalog.listCargos(areaId);
    }

    async createCargo(areaId: number, request: CreateCatalogRequest): Promise<Cargo> {
        return this.getData(
            this.http.post<AdminApiResponse<Cargo>>(`${this.base}/areas/${areaId}/cargos`, request),
            'No se pudo crear el cargo.',
        );
    }

    async updateCargo(areaId: number, cargoId: number, request: UpdateCatalogRequest): Promise<Cargo> {
        return this.getData(
            this.http.put<AdminApiResponse<Cargo>>(
                `${this.base}/areas/${areaId}/cargos/${cargoId}`,
                request,
            ),
            'No se pudo actualizar el cargo.',
        );
    }

    async deactivateCargo(areaId: number, cargoId: number): Promise<void> {
        await this.runCommand(
            this.http.delete<AdminApiResponse<unknown>>(
                `${this.base}/areas/${areaId}/cargos/${cargoId}`,
            ),
            'No se pudo desactivar el cargo.',
        );
    }

    async listRoles(): Promise<Role[]> {
        return this.getData(
            this.http.get<AdminApiResponse<Role[]>>(`${this.base}/roles`),
            'No se pudieron cargar los roles.',
        );
    }

    async createRole(request: CreateRoleRequest): Promise<Role> {
        return this.getData(
            this.http.post<AdminApiResponse<Role>>(`${this.base}/roles`, request),
            'No se pudo crear el rol.',
        );
    }

    async updateRole(id: number, request: UpdateRoleRequest): Promise<Role> {
        return this.getData(
            this.http.put<AdminApiResponse<Role>>(`${this.base}/roles/${id}`, request),
            'No se pudo actualizar el rol.',
        );
    }

    async listPermissions(): Promise<Permission[]> {
        return this.getData(
            this.http.get<AdminApiResponse<Permission[]>>(`${this.base}/permisos`),
            'No se pudieron cargar los permisos.',
        );
    }

    async listRolePermissions(roleId: number): Promise<Permission[]> {
        return this.getData(
            this.http.get<AdminApiResponse<Permission[]>>(`${this.base}/roles/${roleId}/permisos`),
            'No se pudieron cargar los permisos del rol.',
        );
    }

    async assignRoleToUser(userId: number, roleId: number): Promise<void> {
        await this.runCommand(
            this.http.post<AdminApiResponse<unknown>>(
                `${this.base}/usuarios/${userId}/roles/${roleId}`,
                null,
            ),
            'No se pudo asignar el rol al usuario.',
        );
    }

    async removeRoleFromUser(userId: number, roleId: number): Promise<void> {
        await this.runCommand(
            this.http.delete<AdminApiResponse<unknown>>(
                `${this.base}/usuarios/${userId}/roles/${roleId}`,
            ),
            'No se pudo quitar el rol del usuario.',
        );
    }

    async assignPermissionToRole(roleId: number, permissionId: number): Promise<void> {
        await this.runCommand(
            this.http.post<AdminApiResponse<unknown>>(
                `${this.base}/roles/${roleId}/permisos/${permissionId}`,
                null,
            ),
            'No se pudo asignar el permiso al rol.',
        );
    }

    async removePermissionFromRole(roleId: number, permissionId: number): Promise<void> {
        await this.runCommand(
            this.http.delete<AdminApiResponse<unknown>>(
                `${this.base}/roles/${roleId}/permisos/${permissionId}`,
            ),
            'No se pudo quitar el permiso del rol.',
        );
    }

    private async getData<T>(
        request: Observable<AdminApiResponse<T>>,
        fallback: string,
    ): Promise<T> {
        const response = await firstValueFrom(request);
        if (!response?.success || response.data === null) throw getApiError(response, fallback);
        return response.data;
    }

    private async runCommand(
        request: Observable<AdminApiResponse<unknown>>,
        fallback: string,
    ): Promise<void> {
        const response = await firstValueFrom(request);
        // Algunos endpoints de comando responden 200 sin cuerpo (body null) en
        // lugar del envoltorio ApiResponse completo; eso no es un fallo, solo
        // la ausencia de un envoltorio. Solo tratamos como error cuando el
        // backend indica explícitamente `success: false`.
        if (response?.success === false) throw getApiError(response, fallback);
    }
}
