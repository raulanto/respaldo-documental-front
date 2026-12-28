import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import type { BlogApiResponse, BlogSummary } from '@/features/blogs/models/blog.models';
import type { ProyectoSummary } from '@/features/proyectos/models/proyecto.models';

export interface CategoriaRecientes {
  categoria: string;
  documentos: BlogSummary[];
}

export interface BusquedaResult {
  documentos: BlogSummary[];
  proyectos: ProyectoSummary[];
  /** Solo con `q` vacío/1 letra: vista previa de lo último creado por categoría. */
  recientesPorCategoria?: CategoriaRecientes[];
}

/** Buscador global (`GET /api/busqueda`): documentos de cualquier categoría visible + proyectos, en una sola llamada. */
@Injectable({ providedIn: 'root' })
export class BusquedaApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.NG_APP_URL_AUTH;

  search(q: string, limit = 6): Observable<BlogApiResponse<BusquedaResult>> {
    const params = new HttpParams().set('q', q).set('limit', limit);
    return this.http.get<BlogApiResponse<BusquedaResult>>(`${this.apiUrl}/busqueda`, { params });
  }
}
