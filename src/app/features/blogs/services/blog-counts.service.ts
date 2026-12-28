import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { environment } from '@env/environment';
import type { BlogApiResponse, BlogCategory } from '../models/blog.models';

interface BlogCategoryCount {
  categoria: BlogCategory;
  total: number;
}

/** Tiempo mínimo entre recargas automáticas (al navegar), para no consultar en cada clic. */
const MIN_REFRESH_MS = 10_000;

/**
 * Totales por categoría para los badges del menú (`GET /blogs/conteos`).
 * Coinciden con lo que el usuario ve en "Ver todos" de cada sección: la API solo
 * devuelve las categorías que puede listar.
 */
@Injectable({ providedIn: 'root' })
export class BlogCountsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.NG_APP_URL_AUTH;

  private readonly counts = signal<Partial<Record<BlogCategory, number>>>({});
  private lastLoadedAt = 0;
  private loading = false;

  /** Conteos por categoría; una categoría ausente no se puede listar (sin badge). */
  readonly byCategory = computed(() => this.counts());

  /** Recarga si pasaron al menos 10 s desde la última; `force` ignora ese límite (p. ej. tras crear o borrar). */
  refresh(force = false): void {
    if (this.loading) return;
    if (!force && Date.now() - this.lastLoadedAt < MIN_REFRESH_MS) return;

    this.loading = true;
    this.http.get<BlogApiResponse<BlogCategoryCount[]>>(`${this.apiUrl}/blogs/conteos`).subscribe({
      next: (response) => {
        this.loading = false;
        this.lastLoadedAt = Date.now();
        if (!response.success || !response.data) return;
        const next: Partial<Record<BlogCategory, number>> = {};
        for (const item of response.data) next[item.categoria] = item.total;
        this.counts.set(next);
      },
      // Sin conteos el menú funciona igual; solo no muestra badges.
      error: () => {
        this.loading = false;
        this.lastLoadedAt = Date.now();
      },
    });
  }
}
