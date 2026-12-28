import { Location } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router, UrlTree } from '@angular/router';
import { filter } from 'rxjs';

/**
 * Recuerda las páginas visitadas dentro de la app para que "Volver" regrese
 * exactamente a la página de origen (con sus filtros y paginación), no a una ruta fija.
 *
 * Usa el historial real del navegador (`Location.back()`), así el botón de la app y
 * el botón "atrás" del navegador se comportan igual. Si la página se abrió directo
 * (enlace pegado, recarga), no hay origen dentro de la app y se usa la ruta de respaldo.
 */
@Injectable({ providedIn: 'root' })
export class NavigationHistoryService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly stack: string[] = [];
  private lastTrigger: NavigationStart['navigationTrigger'] = 'imperative';

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationStart))
      .subscribe((event) => (this.lastTrigger = event.navigationTrigger));

    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.record(event.urlAfterRedirects));
  }

  /** Hay una página anterior dentro de la app a la cual regresar. */
  get canGoBack(): boolean {
    return this.stack.length > 1;
  }

  /** Regresa a la página de origen; sin origen dentro de la app, navega a `fallback`. */
  back(fallback: string | UrlTree | readonly unknown[]): void {
    if (this.canGoBack) {
      this.location.back();
      return;
    }
    if (Array.isArray(fallback)) void this.router.navigate(fallback as unknown[]);
    else void this.router.navigateByUrl(fallback as string | UrlTree);
  }

  private record(url: string): void {
    const replace = this.router.lastSuccessfulNavigation()?.extras.replaceUrl === true;

    if (this.lastTrigger === 'popstate') {
      // Atrás/adelante del navegador: si la URL ya estaba, se recorta la pila hasta ella.
      const index = this.stack.lastIndexOf(url);
      if (index >= 0) this.stack.length = index + 1;
      else this.replaceTop(url);
      return;
    }

    if (replace) this.replaceTop(url);
    else if (this.stack[this.stack.length - 1] !== url) this.stack.push(url);
  }

  private replaceTop(url: string): void {
    if (this.stack.length === 0) this.stack.push(url);
    else this.stack[this.stack.length - 1] = url;
  }
}
