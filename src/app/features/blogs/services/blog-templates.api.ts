import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { map, Observable } from 'rxjs';
import {
  BlogTemplate,
  CreateBlogTemplateRequest,
  normalizeBlogTemplate,
  UpdateBlogTemplateRequest,
} from '../models/blog-template.models';
import { BlogApiResponse } from '../models/blog.models';

/**
 * `GET/POST/PUT/DELETE /api/blogs/plantillas` — ver api_doc.md. No hay ruta
 * de renombrar aparte: se hace con el mismo `PUT` mandando el resto de los
 * campos sin tocar.
 *
 * Todas las respuestas se normalizan: las plantillas guardadas antes de
 * agregar tabla, títulos, compactación y citas reciben valores por omisión.
 */
@Injectable({ providedIn: 'root' })
export class BlogTemplatesApi {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.NG_APP_URL_AUTH}/blogs/plantillas`;

  list(): Observable<BlogApiResponse<BlogTemplate[]>> {
    return this.http.get<BlogApiResponse<BlogTemplate[]>>(this.endpoint).pipe(
      map((response) => ({
        ...response,
        data: response.data?.map((template) => normalizeBlogTemplate(template)) ?? null,
      })),
    );
  }

  getById(id: string): Observable<BlogApiResponse<BlogTemplate>> {
    return this.http.get<BlogApiResponse<BlogTemplate>>(`${this.endpoint}/${id}`).pipe(map(normalizeResponse));
  }

  create(request: CreateBlogTemplateRequest): Observable<BlogApiResponse<BlogTemplate>> {
    return this.http.post<BlogApiResponse<BlogTemplate>>(this.endpoint, request).pipe(map(normalizeResponse));
  }

  update(id: string, request: UpdateBlogTemplateRequest): Observable<BlogApiResponse<BlogTemplate>> {
    return this.http
      .put<BlogApiResponse<BlogTemplate>>(`${this.endpoint}/${id}`, request)
      .pipe(map(normalizeResponse));
  }

  delete(id: string): Observable<BlogApiResponse<null>> {
    return this.http.delete<BlogApiResponse<null>>(`${this.endpoint}/${id}`);
  }
}

function normalizeResponse(response: BlogApiResponse<BlogTemplate>): BlogApiResponse<BlogTemplate> {
  return { ...response, data: response.data ? normalizeBlogTemplate(response.data) : null };
}
