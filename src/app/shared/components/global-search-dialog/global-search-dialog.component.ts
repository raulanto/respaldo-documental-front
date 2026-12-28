import { Component, DestroyRef, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { Subject, catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap } from 'rxjs';
import { AppBadgeComponent, AppInputComponent } from '@shared/ui';
import { BusquedaApi, type BusquedaResult } from '@core/services/busqueda.api';
import { blogCategoryLabel, blogStateColor, blogStateLabel, isBlogCategory, type BlogState } from '@/features/blogs/models/blog.models';

const EMPTY_RESULT: BusquedaResult = { documentos: [], proyectos: [], recientesPorCategoria: [] };
/** Debounce de la caja de búsqueda: suficiente para no disparar una llamada por cada tecla. */
const SEARCH_DEBOUNCE_MS = 350;

/** Buscador global: documentos (cualquier categoría visible) y proyectos, abierto desde la barra superior. */
@Component({
  selector: 'app-global-search-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatIconModule, AppInputComponent, AppBadgeComponent],
  template: `
    <div class="global-search">
      <app-input
        #searchInput
        label="Buscar documentos y proyectos"
        placeholder="Escribe al menos 2 letras…"
        prefixIcon="search"
        [clearable]="true"
        [formControl]="queryControl"
      />

      <div class="global-search__results">
        @if (loading()) {
          <p class="global-search__status" role="status">Buscando…</p>
        } @else if (isPreview() && isEmpty()) {
          <p class="global-search__status">Todavía no hay documentos ni proyectos.</p>
        } @else if (!isPreview() && isEmpty()) {
          <p class="global-search__status">Sin resultados para «{{ queryControl.value }}».</p>
        } @else {
          @if (isPreview()) {
            @for (grupo of result().recientesPorCategoria; track grupo.categoria) {
              <h3 class="global-search__heading">{{ categoryLabel(grupo.categoria) }}</h3>
              <ul class="global-search__list">
                @for (doc of grupo.documentos; track doc.id) {
                  <li>
                    <button type="button" class="global-search__item" (click)="openDocumento(doc.slug)">
                      <mat-icon class="global-search__item-icon">description</mat-icon>
                      <span class="global-search__item-text">
                        <span class="global-search__item-title">{{ doc.titulo }}</span>
                        <app-badge [color]="stateColor(doc.estado)" variant="tonal" size="sm">{{ stateLabel(doc.estado) }}</app-badge>
                      </span>
                    </button>
                  </li>
                }
              </ul>
            }
            @if (result().proyectos.length > 0) {
              <h3 class="global-search__heading">Proyectos recientes</h3>
              <ul class="global-search__list">
                @for (proyecto of result().proyectos; track proyecto.id) {
                  <li>
                    <button type="button" class="global-search__item" (click)="openProyecto(proyecto.id)">
                      <mat-icon class="global-search__item-icon">folder_special</mat-icon>
                      <span class="global-search__item-text">
                        <span class="global-search__item-title">{{ proyecto.nombre }}</span>
                        <span class="global-search__item-meta">
                          {{ proyecto.totalDocumentos }} {{ proyecto.totalDocumentos === 1 ? 'documento' : 'documentos' }}
                        </span>
                      </span>
                    </button>
                  </li>
                }
              </ul>
            }
          } @else {
            @if (result().documentos.length > 0) {
              <h3 class="global-search__heading">Documentos</h3>
              <ul class="global-search__list">
                @for (doc of result().documentos; track doc.id) {
                  <li>
                    <button type="button" class="global-search__item" (click)="openDocumento(doc.slug)">
                      <mat-icon class="global-search__item-icon">description</mat-icon>
                      <span class="global-search__item-text">
                        <span class="global-search__item-title">{{ doc.titulo }}</span>
                        <span class="global-search__item-meta">
                          <app-badge color="secondary" variant="tonal" size="sm">{{ categoryLabel(doc.categoria) }}</app-badge>
                          <app-badge [color]="stateColor(doc.estado)" variant="tonal" size="sm">{{ stateLabel(doc.estado) }}</app-badge>
                        </span>
                      </span>
                    </button>
                  </li>
                }
              </ul>
            }
            @if (result().proyectos.length > 0) {
              <h3 class="global-search__heading">Proyectos</h3>
              <ul class="global-search__list">
                @for (proyecto of result().proyectos; track proyecto.id) {
                  <li>
                    <button type="button" class="global-search__item" (click)="openProyecto(proyecto.id)">
                      <mat-icon class="global-search__item-icon">folder_special</mat-icon>
                      <span class="global-search__item-text">
                        <span class="global-search__item-title">{{ proyecto.nombre }}</span>
                        <span class="global-search__item-meta">
                          {{ proyecto.totalDocumentos }} {{ proyecto.totalDocumentos === 1 ? 'documento' : 'documentos' }}
                        </span>
                      </span>
                    </button>
                  </li>
                }
              </ul>
            }
          }
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; width: min(34rem, calc(100vw - 2rem)); }
    .global-search { display: grid; gap: 1rem; padding: 1.25rem; }
    .global-search__results { display: grid; gap: 0.25rem; max-height: 22rem; overflow-y: auto; }
    .global-search__status { margin: 0.5rem 0; color: var(--mat-sys-on-surface-variant); text-align: center; }
    .global-search__heading {
      margin: 0.75rem 0 0.25rem; font-size: 0.8rem; font-weight: 600; text-transform: uppercase;
      letter-spacing: 0.04em; color: var(--mat-sys-on-surface-variant);
    }
    .global-search__list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; }
    .global-search__item {
      display: flex; align-items: center; gap: 0.75rem; width: 100%; text-align: left;
      border: 0; background: transparent; border-radius: 0.5rem; padding: 0.6rem 0.75rem; cursor: pointer;
      color: var(--mat-sys-on-surface); transition: background-color 0.15s ease;
    }
    .global-search__item:hover, .global-search__item:focus-visible {
      background-color: var(--mat-sys-surface-container-low);
      outline: none;
    }
    .global-search__item-icon { color: var(--mat-sys-on-surface-variant); flex-shrink: 0; }
    .global-search__item-text { display: flex; align-items: center; gap: 0.5rem; min-width: 0; flex: 1; }
    .global-search__item-title { font-weight: 500; overflow-wrap: anywhere; flex: 1; }
    .global-search__item-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; font-size: 0.8rem; color: var(--mat-sys-on-surface-variant); }
  `,
})
export class GlobalSearchDialogComponent {
  @ViewChild('searchInput', { read: ElementRef })
  private searchInputRef?: ElementRef<HTMLElement>;

  private readonly dialogRef = inject(MatDialogRef<GlobalSearchDialogComponent>);
  private readonly api = inject(BusquedaApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly queryControl = new FormControl('', { nonNullable: true });
  readonly loading = signal(false);
  readonly result = signal<BusquedaResult>(EMPTY_RESULT);
  readonly isPreview = signal(true);

  private readonly trigger$ = new Subject<string>();

  readonly categoryLabel = (categoria: string) => (isBlogCategory(categoria) ? blogCategoryLabel(categoria) : categoria);
  readonly stateLabel = (estado: string) => blogStateLabel(estado as BlogState);
  readonly stateColor = (estado: string) => blogStateColor(estado as BlogState);

  isEmpty(): boolean {
    const r = this.result();
    return r.documentos.length === 0 && r.proyectos.length === 0 && (r.recientesPorCategoria?.length ?? 0) === 0;
  }

  constructor() {
    this.trigger$
      .pipe(
        // Vista previa inmediata al abrir, sin esperar el debounce de escritura.
        startWith(''),
        // switchMap descarta la petición anterior: sin esto, una respuesta lenta (la vista previa
        // recorre categoría por categoría) podía llegar después de una búsqueda más rápida y
        // pisar sus resultados con la vista previa vieja.
        switchMap((value) => {
          const term = value.trim();
          this.loading.set(true);
          return this.api.search(term).pipe(
            map((response) => ({ term, response })),
            catchError(() => of({ term, response: null })),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ term, response }) => {
        this.loading.set(false);
        this.isPreview.set(term.length < 2);
        if (response) this.result.set(response.data ?? EMPTY_RESULT);
      });

    this.queryControl.valueChanges
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((value) => this.trigger$.next(value));
  }

  ngAfterViewInit(): void {
    this.searchInputRef?.nativeElement.querySelector('input')?.focus();
  }

  openDocumento(slug: string): void {
    this.dialogRef.close();
    void this.router.navigate(['/dashboard/blogs', slug]);
  }

  openProyecto(id: number): void {
    this.dialogRef.close();
    void this.router.navigate(['/dashboard/proyectos', id]);
  }
}
