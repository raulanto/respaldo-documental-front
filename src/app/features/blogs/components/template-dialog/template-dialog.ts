import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { AppButtonComponent, AppSelectComponent, ToastService } from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import { finalize } from 'rxjs';
import type { BlogTemplate } from '../../models/blog-template.models';
import { BlogsApi } from '../../services/blogs.api';
import { BlogTemplatesApi } from '../../services/blog-templates.api';

export interface BlogTemplateDialogData {
  blogId: number;
  plantillaId: string | null;
}

/**
 * Cambia solo la plantilla visual (`PATCH /blogs/{id}/plantilla`): no edita el contenido, no crea
 * versión ni pasa por revisión. Se cierra con la plantilla elegida (`null` = sin plantilla) o
 * `undefined` si se cancela.
 */
@Component({
  selector: 'app-blog-template-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatIconModule, AppButtonComponent, AppSelectComponent],
  template: `
    <header class="template-dialog__header">
      <h2 mat-dialog-title id="blog-template-title">Cambiar plantilla</h2>
      <button appButton type="button" variant="text" color="secondary" aria-label="Cerrar diálogo" mat-dialog-close>
        <mat-icon>close</mat-icon>
      </button>
    </header>

    <mat-dialog-content aria-labelledby="blog-template-title">
      <p class="template-dialog__hint">
        Solo cambia cómo se ve (colores, tipografía, índice). No modifica el contenido, no crea una versión
        ni pasa por revisión, y se aplica de inmediato aunque el documento esté publicado.
      </p>
      @if (error(); as message) {
        <p class="template-dialog__error" role="alert">{{ message }}</p>
      }
      <app-select
        label="Plantilla de diseño"
        placeholder="Sin plantilla"
        [formControl]="control"
        [options]="options()"
        [disabled]="loading() || saving()"
      />
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button appButton type="button" variant="text" color="secondary" mat-dialog-close>Cancelar</button>
      <button
        appButton
        type="button"
        variant="filled"
        color="primary"
        [loading]="saving()"
        [disabled]="loading() || saving() || !changed()"
        (click)="save()"
      >
        Guardar plantilla
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .template-dialog__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-right: 0.75rem;
    }
    .template-dialog__hint {
      margin: 0 0 1rem;
      color: var(--mat-sys-on-surface-variant);
    }
    .template-dialog__error {
      margin: 0 0 1rem;
      color: var(--mat-sys-error);
    }
  `,
})
export class BlogTemplateDialogComponent implements OnInit {
  private readonly data = inject<BlogTemplateDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<BlogTemplateDialogComponent, string | null>);
  private readonly blogsApi = inject(BlogsApi);
  private readonly templatesApi = inject(BlogTemplatesApi);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly control = new FormControl<string | null>(this.data.plantillaId);
  readonly templates = signal<BlogTemplate[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  private readonly selected = signal<string | null>(this.data.plantillaId);
  readonly changed = computed(() => this.selected() !== this.data.plantillaId);
  readonly options = computed<SelectOption<string | null>[]>(() => [
    { value: null, label: 'Sin plantilla' },
    ...this.templates().map((template) => ({ value: template.id, label: template.nombre })),
  ]);

  constructor() {
    this.control.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.selected.set(value ?? null));
  }

  ngOnInit(): void {
    this.loading.set(true);
    this.templatesApi
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (response.success && response.data) this.templates.set(response.data);
          else this.error.set(response.message || 'No se pudieron cargar las plantillas.');
        },
        error: () => this.error.set('No se pudieron cargar las plantillas.'),
      });
  }

  save(): void {
    const plantillaId = this.selected();
    this.saving.set(true);
    this.error.set(null);
    this.blogsApi
      .updateTemplate(this.data.blogId, plantillaId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.error.set(response.message || 'No se pudo cambiar la plantilla.');
            return;
          }
          this.toast.success('Plantilla actualizada.');
          this.dialogRef.close(plantillaId);
        },
        error: (error: unknown) => {
          const body = error instanceof HttpErrorResponse ? (error.error as { message?: unknown } | null) : null;
          this.error.set(
            typeof body?.message === 'string' && body.message ? body.message : 'No se pudo cambiar la plantilla.',
          );
        },
      });
  }
}
