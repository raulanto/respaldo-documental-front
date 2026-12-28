import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { map, Observable } from 'rxjs';
import {
    BackendBlogListDto,
    BackendBlogVersionListDto,
    Blog,
    BlogAcuse,
    BlogApiResponse,
    BlogListQuery,
    BlogPagination,
    BlogState,
    BlogSummary,
    BlogVisibility,
    BlogVersion,
    BlogVisits,
    PendingBlogVersion,
    CreateBlogRequest,
    UpdateBlogDestinationRequest,
    normalizeBlog,
    normalizeBlogAcuse,
    normalizeBlogSummary,
    normalizeBlogVisits,
    normalizePendingBlogVersion,
    normalizeBlogVersion,
    UpdateBlogRequest,
} from '../models/blog.models';

@Injectable({ providedIn: 'root' })
export class BlogsApi {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = environment.NG_APP_URL_AUTH;

    list(query: BlogListQuery = {}): Observable<BlogApiResponse<BlogSummary[]>> {
        return this.http
            .get<BlogApiResponse<BackendBlogListDto | BlogSummary[]>>(`${this.apiUrl}/blogs`, {
                params: this.createListParams(query),
            })
            .pipe(map((res) => this.transformListResponse(res)));
    }

    listMine(query: BlogListQuery = {}): Observable<BlogApiResponse<BlogSummary[]>> {
        return this.http
            .get<BlogApiResponse<BackendBlogListDto | BlogSummary[]>>(`${this.apiUrl}/blogs/mis-blogs`, {
                params: this.createListParams(query),
            })
            .pipe(map((res) => this.transformListResponse(res)));
    }

    listAvailable(query: BlogListQuery = {}): Observable<BlogApiResponse<BlogSummary[]>> {
        return this.http
            .get<BlogApiResponse<BackendBlogListDto | BlogSummary[]>>(`${this.apiUrl}/blogs/disponibles`, {
                params: this.createListParams(query),
            })
            .pipe(map((res) => this.transformListResponse(res)));
    }

    listPendingValidation(query: BlogListQuery = {}): Observable<BlogApiResponse<BlogSummary[]>> {
        return this.http
            .get<BlogApiResponse<BackendBlogListDto | BlogSummary[]>>(`${this.apiUrl}/blogs/pendientes-validacion`, {
                params: this.createListParams(query),
            })
            .pipe(map((res) => this.transformListResponse(res)));
    }

    listPendingValidationVersions(query: BlogListQuery = {}): Observable<BlogApiResponse<PendingBlogVersion[]>> {
        return this.http
            .get<BlogApiResponse<BackendBlogVersionListDto | unknown[]>>(
                `${this.apiUrl}/blogs/pendientes-validacion/versiones`,
                { params: this.createListParams(query) },
            )
            .pipe(
                map((response) => {
                    if (response.data === null) return { ...response, data: null };

                    let rawItems: unknown[];
                    let pagination: BlogPagination | null = response.pagination ?? null;
                    if (Array.isArray(response.data)) {
                        rawItems = response.data;
                    } else if (typeof response.data === 'object') {
                        const list = response.data;
                        if (!Array.isArray(list.items)) {
                            throw new Error('El servidor devolvió la cola de versiones con un formato no válido.');
                        }
                        rawItems = list.items;
                        if (!pagination) {
                            const totalPages = Math.ceil(list.total / Math.max(list.pageSize, 1));
                            pagination = {
                                page: list.page,
                                pageSize: list.pageSize,
                                totalItems: list.total,
                                totalPages,
                                hasNextPage: list.page < totalPages,
                                hasPreviousPage: list.page > 1,
                            };
                        }
                    } else {
                        throw new Error('El servidor devolvió la cola de versiones con un formato no válido.');
                    }

                    return {
                        ...response,
                        data: rawItems.map(normalizePendingBlogVersion),
                        pagination,
                    };
                }),
            );
    }

    getById(id: number): Observable<BlogApiResponse<Blog>> {
        return this.http.get<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}`).pipe(
            map((res) => ({
                ...res,
                data: res.data ? normalizeBlog(res.data) : null,
            })),
        );
    }

    create(request: CreateBlogRequest): Observable<BlogApiResponse<Blog>> {
        return this.http.post<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs`, request).pipe(
            map((res) => ({
                ...res,
                data: res.data ? normalizeBlog(res.data) : null,
            })),
        );
    }

    update(id: number, request: UpdateBlogRequest): Observable<BlogApiResponse<Blog | null>> {
        return this.http.put<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}`, request).pipe(
            map((res) => ({
                ...res,
                data: res.data ? normalizeBlog(res.data) : null,
            })),
        );
    }

    delete(id: number): Observable<BlogApiResponse<null>> {
        return this.http.delete<BlogApiResponse<null>>(`${this.apiUrl}/blogs/${id}`);
    }

    updateState(id: number, estado: BlogState): Observable<BlogApiResponse<null>> {
        return this.http.patch<BlogApiResponse<null>>(`${this.apiUrl}/blogs/${id}/estado`, {
            estado,
        });
    }

    listVersions(id: number): Observable<BlogApiResponse<BlogVersion[]>> {
        return this.http.get<BlogApiResponse<unknown[]>>(`${this.apiUrl}/blogs/${id}/versiones`).pipe(
            map((response) => ({
                ...response,
                data: response.data?.map(normalizeBlogVersion) ?? null,
            })),
        );
    }

    getVersion(id: number, versionId: number): Observable<BlogApiResponse<BlogVersion>> {
        return this.http
            .get<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/versiones/${versionId}`)
            .pipe(
                map((response) => ({
                    ...response,
                    data: response.data ? normalizeBlogVersion(response.data) : null,
                })),
            );
    }

    validateVersion(id: number, versionId: number): Observable<BlogApiResponse<BlogVersion>> {
        return this.http.post<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/versiones/${versionId}/validaciones`, null).pipe(
            map((response) => ({
                ...response,
                data: response.data ? normalizeBlogVersion(response.data) : null,
            })),
        );
    }

    publishVersion(id: number, versionId: number): Observable<BlogApiResponse<BlogVersion>> {
        return this.http.post<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/versiones/${versionId}/publicar`, null).pipe(
            map((response) => ({
                ...response,
                data: response.data ? normalizeBlogVersion(response.data) : null,
            })),
        );
    }

    /**
     * Solo acepta una versión en REEMPLAZADO: intercambia estado con la vigente (que pasa a
     * REEMPLAZADO) y copia título/descripción/contenido/PDF/etiquetas/medios al blog. No crea
     * versión nueva ni exige revalidación.
     */
    /** `PATCH .../etiqueta`: cambia el número visible (p. ej. "2.1.2"); no crea versión ni pasa por revisión. */
    setVersionLabel(id: number, versionId: number, etiqueta: string): Observable<BlogApiResponse<BlogVersion>> {
        return this.http
            .patch<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/versiones/${versionId}/etiqueta`, { etiqueta })
            .pipe(map((response) => ({ ...response, data: response.data ? normalizeBlogVersion(response.data) : null })));
    }

    /** `PATCH .../descripcion`: descripción de la modificación del control de cambios (vacía = apartados afectados). */
    setVersionChangeDescription(
        id: number,
        versionId: number,
        descripcion: string | null,
    ): Observable<BlogApiResponse<BlogVersion>> {
        return this.http
            .patch<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/versiones/${versionId}/descripcion`, {
                descripcion,
            })
            .pipe(map((response) => ({ ...response, data: response.data ? normalizeBlogVersion(response.data) : null })));
    }

    /** `POST .../duplicar`: crea un BORRADOR copiando la versión indicada (409 si ya hay un borrador). */
    duplicateVersion(id: number, versionId: number, etiqueta?: string | null): Observable<BlogApiResponse<BlogVersion>> {
        return this.http
            .post<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/versiones/${versionId}/duplicar`, {
                etiqueta: etiqueta || null,
            })
            .pipe(map((response) => ({ ...response, data: response.data ? normalizeBlogVersion(response.data) : null })));
    }

    /** `POST .../enviar`: manda un BORRADOR a validación (o publica la circular sin grupo). */
    submitVersion(id: number, versionId: number): Observable<BlogApiResponse<BlogVersion>> {
        return this.http
            .post<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/versiones/${versionId}/enviar`, null)
            .pipe(map((response) => ({ ...response, data: response.data ? normalizeBlogVersion(response.data) : null })));
    }

    /** `DELETE .../versiones/{versionId}`: borrado lógico; la versión publicada vigente da 409. */
    deleteVersion(id: number, versionId: number): Observable<unknown> {
        return this.http.delete(`${this.apiUrl}/blogs/${id}/versiones/${versionId}`);
    }

    reactivateVersion(id: number, versionId: number): Observable<BlogApiResponse<BlogVersion>> {
        return this.http.post<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/versiones/${versionId}/reactivar`, null).pipe(
            map((response) => ({
                ...response,
                data: response.data ? normalizeBlogVersion(response.data) : null,
            })),
        );
    }

    updateVisibility(id: number, visibilidad: BlogVisibility): Observable<BlogApiResponse<null>> {
        return this.http.patch<BlogApiResponse<null>>(`${this.apiUrl}/blogs/${id}/visibilidad`, {
            visibilidad,
        });
    }

    /** `PATCH /blogs/{id}/plantilla`: solo cambia la plantilla visual; no crea versión ni pasa por revisión. */
    updateTemplate(id: number, plantillaId: string | null): Observable<BlogApiResponse<null>> {
        return this.http.patch<BlogApiResponse<null>>(`${this.apiUrl}/blogs/${id}/plantilla`, { plantillaId });
    }

    updateDestinations(id: number, request: UpdateBlogDestinationRequest): Observable<BlogApiResponse<null>> {
        return this.http.patch<BlogApiResponse<null>>(`${this.apiUrl}/blogs/${id}/destino`, request);
    }

    readBySlug(slug: string): Observable<BlogApiResponse<Blog>> {
        return this.http.get<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/leer/${encodeURIComponent(slug)}`).pipe(
            map((res) => ({
                ...res,
                data: res.data ? normalizeBlog(res.data) : null,
            })),
        );
    }

    getVisits(id: number): Observable<BlogApiResponse<BlogVisits>> {
        return this.http.get<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/vistas`).pipe(
            map((response) => ({
                ...response,
                data: response.data ? normalizeBlogVisits(response.data) : null,
            })),
        );
    }

    /** Solo CIRCULARES publicadas; idempotente (ya confirmado no pisa la fecha). */
    /** `GET /{id}/pdf`: el PDF adjunto como archivo, autenticado (requiere ser autor o `blogs.pdf.descargar`). */
    downloadPdf(id: number): Observable<Blob> {
        return this.http.get(`${this.apiUrl}/blogs/${id}/pdf`, { responseType: 'blob' });
    }

    registerAcuse(id: number): Observable<BlogApiResponse<BlogAcuse>> {
        return this.http.post<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/${id}/acuse`, null).pipe(
            map((response) => ({
                ...response,
                data: response.data ? normalizeBlogAcuse(response.data) : null,
            })),
        );
    }

    getAcuses(id: number): Observable<BlogApiResponse<BlogAcuse[]>> {
        return this.http.get<BlogApiResponse<unknown[]>>(`${this.apiUrl}/blogs/${id}/acuses`).pipe(
            map((response) => ({
                ...response,
                data: response.data?.map(normalizeBlogAcuse) ?? null,
            })),
        );
    }

    readShared(token: string, codigo?: string): Observable<BlogApiResponse<Blog>> {
        let params = new HttpParams();
        if (codigo) params = params.set('codigo', codigo);
        return this.http.get<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/compartido/${encodeURIComponent(token)}`, { params }).pipe(
            map((res) => ({
                ...res,
                data: res.data ? normalizeBlog(res.data) : null,
            })),
        );
    }

    /** `GET /blogs/invitacion/{token}`: lectura pública con el token de una invitación (404, 409 o 429 si falla). */
    readInvitation(token: string, codigo?: string): Observable<BlogApiResponse<Blog>> {
        let params = new HttpParams();
        if (codigo) params = params.set('codigo', codigo);
        return this.http
            .get<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/invitacion/${encodeURIComponent(token)}`, { params })
            .pipe(
                map((res) => ({
                    ...res,
                    data: res.data ? normalizeBlog(res.data) : null,
                })),
            );
    }

    private transformListResponse(res: BlogApiResponse<BackendBlogListDto | BlogSummary[]>): BlogApiResponse<BlogSummary[]> {
        let items: BlogSummary[] = [];
        let pagination: BlogPagination | null = res.pagination ?? null;

        if (res.data) {
            if (Array.isArray(res.data)) {
                items = res.data.map(normalizeBlogSummary);
            } else if (typeof res.data === 'object' && 'items' in res.data && Array.isArray(res.data.items)) {
                const listDto = res.data as BackendBlogListDto;
                items = listDto.items.map(normalizeBlogSummary);
                if (!pagination) {
                    const totalPages = Math.ceil(listDto.total / (listDto.pageSize || 1));
                    pagination = {
                        page: listDto.page,
                        pageSize: listDto.pageSize,
                        totalItems: listDto.total,
                        totalPages,
                        hasNextPage: listDto.page < totalPages,
                        hasPreviousPage: listDto.page > 1,
                    };
                }
            }
        }

        return {
            ...res,
            data: items,
            pagination,
        };
    }

    private createListParams(query: BlogListQuery): HttpParams {
        let params = new HttpParams();
        if (query.page !== undefined) params = params.set('Page', query.page);
        if (query.pageSize !== undefined) params = params.set('PageSize', query.pageSize);
        if (query.etiqueta) params = params.set('Etiqueta', query.etiqueta);
        if (query.estado) params = params.set('Estado', query.estado);
        if (query.search) params = params.set('Search', query.search);
        if (query.categoria) params = params.set('Categoria', query.categoria);
        return params;
    }
}
