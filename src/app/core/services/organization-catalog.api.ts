import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { firstValueFrom, Observable } from 'rxjs';
import type { Area, Cargo } from '../models/organization-catalog.model';

interface CatalogApiResponse<T> {
    success: boolean;
    message: string | null;
    data: T | null;
    errors: string[] | null;
}

function getApiError(response: CatalogApiResponse<unknown> | null, fallback: string): Error {
    const details = response?.errors?.filter(Boolean).join(' ');
    return new Error(details || response?.message || fallback);
}

@Injectable({ providedIn: 'root' })
export class OrganizationCatalogApi {
    private readonly http = inject(HttpClient);
    private readonly base = environment.NG_APP_URL_AUTH;

    async listAreas(): Promise<Area[]> {
        return this.getData(
            this.http.get<CatalogApiResponse<Area[]>>(`${this.base}/areas`),
            'No se pudieron cargar las áreas.',
        );
    }

    async listCargos(areaId: number): Promise<Cargo[]> {
        return this.getData(
            this.http.get<CatalogApiResponse<Cargo[]>>(`${this.base}/areas/${areaId}/cargos`),
            'No se pudieron cargar los cargos.',
        );
    }

    private async getData<T>(
        request: Observable<CatalogApiResponse<T>>,
        fallback: string,
    ): Promise<T> {
        const response = await firstValueFrom(request);
        if (!response?.success || response.data === null) throw getApiError(response, fallback);
        return response.data;
    }
}
