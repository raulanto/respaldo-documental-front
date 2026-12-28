import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import {
  AppAutocompleteComponent,
  AppButtonComponent,
  AppInputComponent,
  ToastService,
} from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';
import { getErrorMessage } from '@core/utils/http-error.utils';
import { ProyectosApi } from '../../services/proyectos.api';
import { PROYECTO_PERMISSIONS } from '../../models/proyecto-permissions';

export interface AddToProjectDialogData {
  blogId: number;
  blogTitulo: string;
}

/** Diálogo reutilizable desde cualquier vista de documentos para adjuntarlo a un proyecto existente o nuevo. */
@Component({
  selector: 'app-add-to-project-dialog',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatIconModule,
    AppButtonComponent,
    AppInputComponent,
    AppAutocompleteComponent,
  ],
  template: `
    <header class="add-to-project-dialog__header">
      <h2 mat-dialog-title id="add-to-project-title">Agregar a proyecto</h2>
      <button appButton type="button" variant="text" color="secondary" aria-label="Cerrar diálogo" mat-dialog-close>
        <mat-icon>close</mat-icon>
      </button>
    </header>
    <mat-dialog-content aria-labelledby="add-to-project-title" class="add-to-project-dialog__content">
      <p class="add-to-project-dialog__hint">«{{ data.blogTitulo }}»</p>

      @if (errorMessage()) {
        <p class="add-to-project-dialog__error" role="alert">{{ errorMessage() }}</p>
      }

      @if (projectOptions().length > 0) {
        <app-autocomplete
          label="Proyecto existente"
          placeholder="Buscar por nombre…"
          prefixIcon="search"
          [options]="projectOptions()"
          [ngModel]="selectedProjectId()"
          (ngModelChange)="selectExisting($event)"
          [ngModelOptions]="{ standalone: true }"
          [disabled]="saving()"
        />
      } @else if (!loading()) {
        <p class="add-to-project-dialog__status">No tienes proyectos todavía.</p>
      }

      @if (canCreate()) {
        <div class="add-to-project-dialog__divider">
          <span>o crea uno nuevo</span>
        </div>
        <form [formGroup]="createForm" (ngSubmit)="createAndAdd()" class="add-to-project-dialog__create-form">
          <app-input label="Nombre del proyecto" formControlName="nombre" [required]="true" [maxLength]="200" />
          <button
            appButton
            type="submit"
            variant="outlined"
            color="primary"
            icon="create_new_folder"
            [loading]="creating()"
            [disabled]="creating() || saving()"
          >
            Crear y agregar
          </button>
        </form>
      }
    </mat-dialog-content>
  `,
  styles: `
    :host { display: block; width: min(28rem, calc(100vw - 2rem)); }
    .add-to-project-dialog__header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 1.5rem 0; }
    .add-to-project-dialog__header h2 { margin: 0; }
    .add-to-project-dialog__content { display: grid; gap: 1rem; padding-bottom: 1rem; }
    .add-to-project-dialog__hint { margin: 0; color: var(--mat-sys-on-surface-variant); overflow-wrap: anywhere; }
    .add-to-project-dialog__status { margin: 0; color: var(--mat-sys-on-surface-variant); }
    .add-to-project-dialog__error { margin: 0; color: var(--mat-sys-error); }
    .add-to-project-dialog__divider {
      display: flex; align-items: center; gap: 0.75rem; margin-top: 0.25rem;
      color: var(--mat-sys-on-surface-variant); font-size: 0.85rem;
    }
    .add-to-project-dialog__divider::before, .add-to-project-dialog__divider::after {
      content: ''; flex: 1; height: 1px; background: var(--mat-sys-outline-variant);
    }
    .add-to-project-dialog__create-form { display: flex; gap: 0.75rem; align-items: start; }
    .add-to-project-dialog__create-form app-input { flex: 1; }
  `,
})
export class AddToProjectDialogComponent {
  readonly data = inject<AddToProjectDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<AddToProjectDialogComponent, boolean>);
  private readonly api = inject(ProyectosApi);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly creating = signal(false);
  readonly errorMessage = signal('');
  readonly selectedProjectId = signal<number | null>(null);
  private readonly rawProjectOptions = signal<SelectOption<number>[]>([]);

  readonly projectOptions = computed(() => this.rawProjectOptions());
  readonly canCreate = computed(() => this.auth.hasPermission(PROYECTO_PERMISSIONS.crear));

  readonly createForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(200)]],
  });

  constructor() {
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.api
      .list({ pageSize: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          const userId = this.auth.user()?.id;
          const canManageAll = this.auth.hasPermission(PROYECTO_PERMISSIONS.editar);
          this.rawProjectOptions.set(
            (response.data?.items ?? [])
              .filter((proyecto) => canManageAll || proyecto.creadoPorId === userId)
              .map((proyecto) => ({
                value: proyecto.id,
                label: proyecto.nombre,
                description: `${proyecto.totalDocumentos} ${proyecto.totalDocumentos === 1 ? 'documento' : 'documentos'}`,
                icon: 'folder_special',
              })),
          );
        },
        error: () => this.toast.error('No se pudieron cargar tus proyectos.'),
      });
  }

  selectExisting(projectId: number | null): void {
    if (projectId === null || this.saving()) return;
    this.saving.set(true);
    this.errorMessage.set('');
    this.api
      .addDocument(projectId, this.data.blogId)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Documento agregado al proyecto.');
          this.dialogRef.close(true);
        },
        error: (error) => {
          this.errorMessage.set(getErrorMessage(error, 'No se pudo agregar el documento.'));
          this.selectedProjectId.set(null);
        },
      });
  }

  createAndAdd(): void {
    if (this.creating()) return;
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    this.creating.set(true);
    this.errorMessage.set('');
    const nombre = this.createForm.getRawValue().nombre.trim();
    this.api
      .create({ nombre, blogIds: [this.data.blogId] })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.creating.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Proyecto creado y documento agregado.');
          this.dialogRef.close(true);
        },
        error: (error) => this.errorMessage.set(getErrorMessage(error, 'No se pudo crear el proyecto.')),
      });
  }
}
