import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';
import {
  BlogApiResponse,
  BlogInvitation,
  BlogLink,
  CreatedBlogInvitation,
  CreatedBlogLink,
  CreateBlogInvitationRequest,
  CreateBlogLinkRequest,
} from '../models/blog.models';

@Injectable({ providedIn: 'root' })
export class ShareApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.NG_APP_URL_AUTH;

  listLinks(blogId: number): Observable<BlogApiResponse<BlogLink[]>> {
    return this.http.get<BlogApiResponse<BlogLink[]>>(
      `${this.apiUrl}/blogs/${blogId}/enlaces`,
    );
  }

  createLink(
    blogId: number,
    request: CreateBlogLinkRequest,
  ): Observable<BlogApiResponse<CreatedBlogLink>> {
    return this.http.post<BlogApiResponse<CreatedBlogLink>>(
      `${this.apiUrl}/blogs/${blogId}/enlaces`,
      request,
    );
  }

  revokeLink(blogId: number, linkId: number): Observable<BlogApiResponse<null>> {
    return this.http.delete<BlogApiResponse<null>>(
      `${this.apiUrl}/blogs/${blogId}/enlaces/${linkId}`,
    );
  }

  /** Borra el enlace definitivamente: deja de funcionar y sale del listado. */
  deleteLink(blogId: number, linkId: number): Observable<unknown> {
    return this.http.delete(`${this.apiUrl}/blogs/${blogId}/enlaces/${linkId}/permanente`);
  }

  listInvitations(blogId: number): Observable<BlogApiResponse<BlogInvitation[]>> {
    return this.http.get<BlogApiResponse<BlogInvitation[]>>(
      `${this.apiUrl}/blogs/${blogId}/invitaciones`,
    );
  }

  createInvitation(
    blogId: number,
    request: CreateBlogInvitationRequest,
  ): Observable<BlogApiResponse<CreatedBlogInvitation>> {
    return this.http.post<BlogApiResponse<CreatedBlogInvitation>>(
      `${this.apiUrl}/blogs/${blogId}/invitaciones`,
      request,
    );
  }

  revokeInvitation(blogId: number, invitationId: number): Observable<BlogApiResponse<null>> {
    return this.http.delete<BlogApiResponse<null>>(
      `${this.apiUrl}/blogs/${blogId}/invitaciones/${invitationId}`,
    );
  }

  /** Borra la invitación definitivamente: su enlace deja de funcionar y sale del listado. */
  deleteInvitation(blogId: number, invitationId: number): Observable<unknown> {
    return this.http.delete(
      `${this.apiUrl}/blogs/${blogId}/invitaciones/${invitationId}/permanente`,
    );
  }

  acceptInvitation(token: string): Observable<BlogApiResponse<null>> {
    return this.http.post<BlogApiResponse<null>>(
      `${this.apiUrl}/invitaciones/${encodeURIComponent(token)}/aceptar`,
      {},
    );
  }
}
