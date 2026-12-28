import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';
import { BlogApiResponse, BlogTag, CreateEtiquetaRequest } from '../models/blog.models';

@Injectable({ providedIn: 'root' })
export class TagsApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.NG_APP_URL_AUTH;

  list(): Observable<BlogApiResponse<BlogTag[]>> {
    return this.http.get<BlogApiResponse<BlogTag[]>>(`${this.apiUrl}/etiquetas`);
  }

  create(request: CreateEtiquetaRequest): Observable<BlogApiResponse<BlogTag>> {
    return this.http.post<BlogApiResponse<BlogTag>>(`${this.apiUrl}/etiquetas`, request);
  }
}
