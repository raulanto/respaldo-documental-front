import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '@env/environment';
import { resolveMediaUrl } from '@core/utils/media-url';
import {
    CreateProyectoInvitationRequest,
    CreateProyectoLinkRequest,
    CreateProyectoRequest,
    Proyecto,
    ProyectoApiResponse,
    ProyectoInvitation,
    ProyectoInvitationCreated,
    ProyectoLink,
    ProyectoLinkCreated,
    ProyectoListQuery,
    ProyectoRead,
    ProyectoSummary,
    UpdateProyectoRequest,
} from '../models/proyecto.models';

function resolveProyectoReadUrls(proyecto: ProyectoRead): ProyectoRead {
    return {
        ...proyecto,
        documentos: proyecto.documentos.map((doc) => ({
            ...doc,
            contenidoPdfUrl: doc.contenidoPdfUrl ? resolveMediaUrl(doc.contenidoPdfUrl) : doc.contenidoPdfUrl,
        })),
    };
}

@Injectable({ providedIn: 'root' })
export class ProyectosApi {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = environment.NG_APP_URL_AUTH;

    list(query: ProyectoListQuery = {}): Observable<ProyectoApiResponse<{ items: ProyectoSummary[] }>> {
        let params = new HttpParams();
        if (query.page) params = params.set('page', query.page);
        if (query.pageSize) params = params.set('pageSize', query.pageSize);
        if (query.search) params = params.set('search', query.search);
        return this.http.get<ProyectoApiResponse<{ items: ProyectoSummary[] }>>(`${this.apiUrl}/proyectos`, { params });
    }

    getById(id: number): Observable<ProyectoApiResponse<Proyecto>> {
        return this.http.get<ProyectoApiResponse<Proyecto>>(`${this.apiUrl}/proyectos/${id}`);
    }

    create(request: CreateProyectoRequest): Observable<ProyectoApiResponse<Proyecto>> {
        return this.http.post<ProyectoApiResponse<Proyecto>>(`${this.apiUrl}/proyectos`, request);
    }

    update(id: number, request: UpdateProyectoRequest): Observable<ProyectoApiResponse<null>> {
        return this.http.put<ProyectoApiResponse<null>>(`${this.apiUrl}/proyectos/${id}`, request);
    }

    delete(id: number): Observable<ProyectoApiResponse<null>> {
        return this.http.delete<ProyectoApiResponse<null>>(`${this.apiUrl}/proyectos/${id}`);
    }

    addDocument(id: number, blogId: number): Observable<ProyectoApiResponse<Proyecto>> {
        return this.http.post<ProyectoApiResponse<Proyecto>>(`${this.apiUrl}/proyectos/${id}/documentos`, { blogId });
    }

    removeDocument(id: number, blogId: number): Observable<ProyectoApiResponse<null>> {
        return this.http.delete<ProyectoApiResponse<null>>(`${this.apiUrl}/proyectos/${id}/documentos/${blogId}`);
    }

    getLinks(id: number): Observable<ProyectoApiResponse<ProyectoLink[]>> {
        return this.http.get<ProyectoApiResponse<ProyectoLink[]>>(`${this.apiUrl}/proyectos/${id}/enlaces`);
    }

    createLink(id: number, request: CreateProyectoLinkRequest): Observable<ProyectoApiResponse<ProyectoLinkCreated>> {
        return this.http.post<ProyectoApiResponse<ProyectoLinkCreated>>(`${this.apiUrl}/proyectos/${id}/enlaces`, request);
    }

    revokeLink(id: number, linkId: number): Observable<ProyectoApiResponse<null>> {
        return this.http.delete<ProyectoApiResponse<null>>(`${this.apiUrl}/proyectos/${id}/enlaces/${linkId}`);
    }

    deleteLink(id: number, linkId: number): Observable<ProyectoApiResponse<null>> {
        return this.http.delete<ProyectoApiResponse<null>>(`${this.apiUrl}/proyectos/${id}/enlaces/${linkId}/permanente`);
    }

    /** `GET /proyectos/compartido/{token}`: público, sin sesión. */
    readShared(token: string, codigo?: string): Observable<ProyectoApiResponse<ProyectoRead>> {
        let params = new HttpParams();
        if (codigo) params = params.set('codigo', codigo);
        return this.http
            .get<ProyectoApiResponse<ProyectoRead>>(`${this.apiUrl}/proyectos/compartido/${token}`, { params })
            .pipe(map((response) => ({ ...response, data: response.data ? resolveProyectoReadUrls(response.data) : null })));
    }

    /** `GET /proyectos/invitacion/{token}`: público, sin sesión. */
    readInvitation(token: string, codigo?: string): Observable<ProyectoApiResponse<ProyectoRead>> {
        let params = new HttpParams();
        if (codigo) params = params.set('codigo', codigo);
        return this.http
            .get<ProyectoApiResponse<ProyectoRead>>(`${this.apiUrl}/proyectos/invitacion/${token}`, { params })
            .pipe(map((response) => ({ ...response, data: response.data ? resolveProyectoReadUrls(response.data) : null })));
    }

    getInvitations(id: number): Observable<ProyectoApiResponse<ProyectoInvitation[]>> {
        return this.http.get<ProyectoApiResponse<ProyectoInvitation[]>>(`${this.apiUrl}/proyectos/${id}/invitaciones`);
    }

    createInvitation(
        id: number,
        request: CreateProyectoInvitationRequest,
    ): Observable<ProyectoApiResponse<ProyectoInvitationCreated>> {
        return this.http.post<ProyectoApiResponse<ProyectoInvitationCreated>>(
            `${this.apiUrl}/proyectos/${id}/invitaciones`,
            request,
        );
    }

    revokeInvitation(id: number, invitationId: number): Observable<ProyectoApiResponse<null>> {
        return this.http.delete<ProyectoApiResponse<null>>(`${this.apiUrl}/proyectos/${id}/invitaciones/${invitationId}`);
    }

    deleteInvitation(id: number, invitationId: number): Observable<ProyectoApiResponse<null>> {
        return this.http.delete<ProyectoApiResponse<null>>(
            `${this.apiUrl}/proyectos/${id}/invitaciones/${invitationId}/permanente`,
        );
    }
}
