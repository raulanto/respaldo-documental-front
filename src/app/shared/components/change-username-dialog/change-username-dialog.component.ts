import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { AppButtonComponent, AppInputComponent, ToastService } from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';
import { getErrorMessage } from '@core/utils/http-error.utils';

/**
 * Para que un administrador renombre a otro usuario: nombre actual y cómo guardarlo
 * (`PUT /usuarios/{id}`). Sin estos datos, el diálogo cambia el nombre del propio usuario.
 */
export interface ChangeUsernameDialogData {
  currentName: string;
  /** Nombre visible en el título, p. ej. el correo del usuario. */
  subject?: string;
  save: (nombreUsuario: string) => Promise<void>;
}

/**
 * Cambia el nombre de usuario del propio usuario (`PUT /Auth/nombre-usuario`). Se usa para iniciar
 * sesión, así que debe ser único; no admite espacios ni '@'.
 */
@Component({
  selector: 'app-change-username-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatIconModule, AppButtonComponent, AppInputComponent],
  template: `
    <header class="change-username-dialog__header">
      <h2 mat-dialog-title id="change-username-title">
        Cambiar nombre de usuario
        @if (data?.subject) {
          <span class="change-username-dialog__subject">{{ data?.subject }}</span>
        }
      </h2>
      <button appButton type="button" variant="text" color="secondary" aria-label="Cerrar diálogo" mat-dialog-close>
        <mat-icon>close</mat-icon>
      </button>
    </header>

    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content aria-labelledby="change-username-title" class="change-username-dialog__content">
        <p class="change-username-dialog__hint">
          @if (data) {
            Es el nombre con el que el usuario inicia sesión (también puede usar su correo). El nombre anterior
            dejará de servir para entrar.
          } @else {
            Es el nombre con el que inicias sesión (también puedes seguir usando tu correo).
          }
        </p>
        @if (errorMessage()) {
          <p class="change-username-dialog__error" role="alert">{{ errorMessage() }}</p>
        }
        <app-input
          label="Nombre de usuario"
          formControlName="nombreUsuario"
          [required]="true"
          [maxLength]="50"
          [errorMessage]="nombreErrorMessage"
        />
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button appButton type="button" variant="text" color="secondary" mat-dialog-close>Cancelar</button>
        <button appButton type="submit" variant="filled" color="primary" [loading]="saving()" [disabled]="saving()">
          Guardar
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    :host {
      display: block;
      width: min(28rem, calc(100vw - 2rem));
      color: var(--mat-sys-on-surface);
    }
    .change-username-dialog__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem 1.5rem 0;
    }
    .change-username-dialog__header h2 {
      margin: 0;
    }
    .change-username-dialog__subject {
      display: block;
      color: var(--mat-sys-on-surface-variant);
      font-size: 0.875rem;
      font-weight: 400;
    }
    .change-username-dialog__content {
      display: grid;
      gap: 1rem;
    }
    .change-username-dialog__hint {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
    .change-username-dialog__error {
      margin: 0;
      color: var(--mat-sys-error);
    }
  `,
})
export class ChangeUsernameDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<ChangeUsernameDialogComponent, string>);
  private readonly fb = inject(FormBuilder);
  private readonly authStore = inject(AuthStore);
  private readonly toast = inject(ToastService);
  readonly data = inject<ChangeUsernameDialogData | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly currentName = this.data?.currentName ?? this.authStore.user()?.nombreUsuario ?? '';

  readonly saving = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.fb.nonNullable.group({
    nombreUsuario: [
      this.currentName,
      [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[^\s@]+$/)],
    ],
  });

  get nombreErrorMessage(): string | null {
    const control = this.form.controls.nombreUsuario;
    if (!control.touched) return null;
    if (control.hasError('required')) return 'Escribe tu nombre de usuario.';
    if (control.hasError('minlength')) return 'Debe tener al menos 3 caracteres.';
    if (control.hasError('maxlength')) return 'Puede tener hasta 50 caracteres.';
    if (control.hasError('pattern')) return 'No puede tener espacios ni "@".';
    return null;
  }

  async submit(): Promise<void> {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const nombreUsuario = this.form.getRawValue().nombreUsuario.trim();
    if (nombreUsuario === this.currentName) {
      this.dialogRef.close(nombreUsuario);
      return;
    }

    this.saving.set(true);
    this.errorMessage.set('');
    try {
      if (this.data) await this.data.save(nombreUsuario);
      else await this.authStore.updateUsername(nombreUsuario);
      this.toast.success('Nombre de usuario actualizado.');
      this.dialogRef.close(nombreUsuario);
    } catch (error) {
      this.errorMessage.set(getErrorMessage(error, 'No se pudo cambiar el nombre de usuario.'));
    } finally {
      this.saving.set(false);
    }
  }
}
