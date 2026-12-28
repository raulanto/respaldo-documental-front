import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { AppButtonComponent, AppInputComponent, ToastService } from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';

function passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
  const newPassword = control.get('newPassword')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return newPassword && confirmPassword && newPassword !== confirmPassword
    ? { passwordMismatch: true }
    : null;
}

@Component({
  selector: 'app-change-password-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatIconModule, AppButtonComponent, AppInputComponent],
  templateUrl: './change-password-dialog.component.html',
  styleUrl: './change-password-dialog.component.css',
})
export class ChangePasswordDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<ChangePasswordDialogComponent>);
  private readonly fb = inject(FormBuilder);
  private readonly authStore = inject(AuthStore);
  private readonly toast = inject(ToastService);

  readonly saving = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatchValidator },
  );

  get currentPasswordErrorMessage(): string | null {
    const control = this.form.controls.currentPassword;
    return control.touched && control.hasError('required')
      ? 'Ingresa tu contraseña actual.'
      : null;
  }

  get newPasswordErrorMessage(): string | null {
    const control = this.form.controls.newPassword;
    if (!control.touched) return null;
    if (control.hasError('required')) return 'La nueva contraseña es requerida.';
    if (control.hasError('minlength')) return 'Debe tener al menos 6 caracteres.';
    return null;
  }

  get confirmPasswordErrorMessage(): string | null {
    const control = this.form.controls.confirmPassword;
    if (!control.touched) return null;
    if (control.hasError('required')) return 'Confirma la nueva contraseña.';
    if (this.form.hasError('passwordMismatch')) return 'Las contraseñas no coinciden.';
    return null;
  }

  async submit(): Promise<void> {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { currentPassword, newPassword } = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set('');
    try {
      await this.authStore.updatePassword(currentPassword, newPassword);
      this.toast.success('Contraseña actualizada.');
      this.dialogRef.close(true);
    } catch (error) {
      this.errorMessage.set(
        error instanceof Error ? error.message : 'No se pudo actualizar la contraseña.',
      );
    } finally {
      this.saving.set(false);
    }
  }
}
