import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { map, Observable } from 'rxjs';
import { BlogApiResponse, ReviewGroup } from '../models/blog.models';

@Injectable({ providedIn: 'root' })
export class ReviewGroupsApi {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = environment.NG_APP_URL_AUTH;
    private readonly endpoint = `${this.apiUrl}/documentos/grupos-revision`;

    list(): Observable<BlogApiResponse<ReviewGroup[]>> {
        return this.http.get<BlogApiResponse<ReviewGroup[]>>(this.endpoint).pipe(
            map((response) => ({
                ...response,
                data:
                    response.data?.map((group) => ({
                        ...group,
                        nombre: group.nombre ?? '',
                        usuarioIds: Array.isArray(group.usuarioIds) ? group.usuarioIds : [],
                    })) ?? null,
            })),
        );
    }

    create(nombre: string): Observable<BlogApiResponse<ReviewGroup>> {
        return this.http.post<BlogApiResponse<ReviewGroup>>(this.endpoint, { nombre });
    }

    update(group: ReviewGroup): Observable<BlogApiResponse<ReviewGroup>> {
        return this.http.put<BlogApiResponse<ReviewGroup>>(`${this.endpoint}/${group.id}`, {
            nombre: group.nombre,
            activo: group.activo,
        });
    }

    addUser(groupId: number, userId: number): Observable<void> {
        return this.http.post<void>(`${this.endpoint}/${groupId}/usuarios/${userId}`, null);
    }

    removeUser(groupId: number, userId: number): Observable<void> {
        return this.http.delete<void>(`${this.endpoint}/${groupId}/usuarios/${userId}`);
    }
}
