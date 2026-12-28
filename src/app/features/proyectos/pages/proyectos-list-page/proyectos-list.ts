import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AppBadgeComponent,
  AppButtonComponent,
  AppCardComponent,
  AppInputComponent,
  AppPageHeaderComponent,
  ConfirmService,
  ToastService,
} from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';
import { getErrorMessage } from '@core/utils/http-error.utils';
import { ProyectosApi } from '../../services/proyectos.api';
import { PROYECTO_PERMISSIONS } from '../../models/proyecto-permissions';
import type { ProyectoSummary } from '../../models/proyecto.models';

@Component({
  selector: 'app-create-proyecto-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatIconModule, AppButtonComponent, AppInputComponent],
  template: `
    <header class="create-proyecto-dialog__header">
      <h2 mat-dialog-title id="create-proyecto-title">Nuevo proyecto</h2>
      <button appButton type="button" variant="text" color="secondary" aria-label="Cerrar diálogo" mat-dialog-close>
        <mat-icon>close</mat-icon>
      </button>
    </header>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content aria-labelledby="create-proyecto-title" class="create-proyecto-dialog__content">
        @if (errorMessage()) {
          <p class="create-proyecto-dialog__error" role="alert">{{ errorMessage() }}</p>
        }
        <app-input label="Nombre" formControlName="nombre" [required]="true" [maxLength]="200" />
        <app-input label="Descripción" formControlName="descripcion" [maxLength]="1000" />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button appButton type="button" variant="text" color="secondary" mat-dialog-close>Cancelar</button>
        <button appButton type="submit" variant="filled" color="primary" [loading]="saving()" [disabled]="saving()">
          Crear
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    :host { display: block; width: min(28rem, calc(100vw - 2rem)); }
    .create-proyecto-dialog__header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 1.5rem 0; }
    .create-proyecto-dialog__header h2 { margin: 0; }
    .create-proyecto-dialog__content { display: grid; gap: 1rem; }
    .create-proyecto-dialog__error { margin: 0; color: var(--mat-sys-error); }
  `,
})
export class CreateProyectoDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<CreateProyectoDialogComponent, ProyectoSummary>);
  private readonly api = inject(ProyectosApi);
  private readonly fb = inject(FormBuilder);

  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(200)]],
    descripcion: ['', [Validators.maxLength(1000)]],
  });

  submit(): void {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    const value = this.form.getRawValue();
    this.api
      .create({ nombre: value.nombre.trim(), descripcion: value.descripcion.trim() || null })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.errorMessage.set(response.message ?? 'No se pudo crear el proyecto.');
            return;
          }
          this.dialogRef.close(response.data);
        },
        error: (error) => this.errorMessage.set(getErrorMessage(error, 'No se pudo crear el proyecto.')),
      });
  }
}

@Component({
  selector: 'app-proyectos-list',
  imports: [DatePipe, FormsModule, MatIconModule, AppPageHeaderComponent, AppCardComponent, AppBadgeComponent, AppButtonComponent, AppInputComponent, ReactiveFormsModule],
  templateUrl: './proyectos-list.html',
  styleUrl: './proyectos-list.scss',
})
export class ProyectosListPage {
  private readonly api = inject(ProyectosApi);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly proyectos = signal<ProyectoSummary[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly search = signal('');
  readonly pendingDeleteId = signal<number | null>(null);

  readonly canCreate = () => this.auth.hasPermission(PROYECTO_PERMISSIONS.crear);

  constructor() {
    this.load();
  }

  onSearch(value: string): void {
    this.search.set(value);
    this.load();
  }

  openProyecto(proyecto: ProyectoSummary): void {
    void this.router.navigate(['/dashboard/proyectos', proyecto.id]);
  }

  canManage(proyecto: ProyectoSummary): boolean {
    return proyecto.creadoPorId === this.auth.user()?.id || this.auth.hasPermission(PROYECTO_PERMISSIONS.eliminar);
  }

  openCreate(): void {
    this.dialog
      .open(CreateProyectoDialogComponent, { width: '28rem', maxWidth: 'calc(100vw - 1rem)' })
      .afterClosed()
      .subscribe((created) => {
        if (created) {
          this.toast.success('Proyecto creado.');
          this.load();
        }
      });
  }

  async remove(proyecto: ProyectoSummary): Promise<void> {
    if (this.pendingDeleteId() !== null) return;
    const confirmed = await this.confirm.ask({
      title: '¿Eliminar proyecto?',
      message: `«${proyecto.nombre}» se eliminará. Los documentos adjuntos no se ven afectados.`,
      confirmLabel: 'Eliminar',
      color: 'error',
      icon: 'delete',
    });
    if (!confirmed) return;

    this.pendingDeleteId.set(proyecto.id);
    this.api
      .delete(proyecto.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.pendingDeleteId.set(null)))
      .subscribe({
        next: () => {
          this.toast.success('Proyecto eliminado.');
          this.proyectos.update((items) => items.filter((item) => item.id !== proyecto.id));
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo eliminar el proyecto.')),
      });
  }

  private load(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.api
      .list({ search: this.search() || undefined, pageSize: 50 })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.errorMessage.set(response.message ?? 'No se pudieron cargar los proyectos.');
            return;
          }
          this.proyectos.set(response.data.items);
        },
        error: (error) => this.errorMessage.set(getErrorMessage(error, 'No se pudieron cargar los proyectos.')),
      });
  }
}
