import { Component, inject, signal } from '@angular/core';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { AppAvatarComponent, AppButtonComponent, ToastService } from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';
import { getErrorMessage } from '@core/utils/http-error.utils';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/** Sube o quita la foto de perfil propia (`PUT`/`DELETE /Auth/foto-perfil`). PNG/JPG/WEBP/GIF, hasta 5 MB. */
@Component({
  selector: 'app-change-photo-dialog',
  imports: [MatDialogModule, MatIconModule, AppButtonComponent, AppAvatarComponent],
  template: `
    <header class="change-photo-dialog__header">
      <h2 mat-dialog-title id="change-photo-title">Cambiar foto de perfil</h2>
      <button appButton type="button" variant="text" color="secondary" aria-label="Cerrar diálogo" mat-dialog-close>
        <mat-icon>close</mat-icon>
      </button>
    </header>

    <mat-dialog-content aria-labelledby="change-photo-title" class="change-photo-dialog__content">
      <p class="change-photo-dialog__hint">PNG, JPG, WEBP o GIF, hasta 5 MB.</p>
      @if (errorMessage()) {
        <p class="change-photo-dialog__error" role="alert">{{ errorMessage() }}</p>
      }

      <div class="change-photo-dialog__preview">
        <app-avatar [label]="currentLabel" [imageUrl]="previewUrl() ?? currentUrl" size="xl" />
      </div>

      <input
        #fileInput
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        (change)="onFileSelected($event)"
      />
      <button appButton type="button" variant="outlined" color="secondary" (click)="fileInput.click()">
        Elegir imagen
      </button>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      @if (currentUrl) {
        <button
          appButton
          type="button"
          variant="text"
          color="error"
          [loading]="removing()"
          [disabled]="saving() || removing()"
          (click)="remove()"
        >
          Quitar foto
        </button>
      }
      <button appButton type="button" variant="text" color="secondary" mat-dialog-close>Cancelar</button>
      <button
        appButton
        type="button"
        variant="filled"
        color="primary"
        [loading]="saving()"
        [disabled]="saving() || removing() || !selectedFile()"
        (click)="submit()"
      >
        Guardar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    :host {
      display: block;
      width: min(24rem, calc(100vw - 2rem));
      color: var(--mat-sys-on-surface);
    }
    .change-photo-dialog__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1rem 1.5rem 0;
    }
    .change-photo-dialog__header h2 {
      margin: 0;
    }
    .change-photo-dialog__content {
      display: grid;
      justify-items: center;
      gap: 1rem;
      text-align: center;
    }
    .change-photo-dialog__hint {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
    .change-photo-dialog__error {
      margin: 0;
      color: var(--mat-sys-error);
    }
    .change-photo-dialog__preview {
      display: flex;
      justify-content: center;
    }
  `,
})
export class ChangePhotoDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<ChangePhotoDialogComponent, void>);
  private readonly authStore = inject(AuthStore);
  private readonly toast = inject(ToastService);

  readonly currentUrl = this.authStore.user()?.fotoPerfilUrl ?? null;
  readonly currentLabel = this.authStore.user()?.nombreUsuario || this.authStore.user()?.correo || 'Usuario';

  readonly saving = signal(false);
  readonly removing = signal(false);
  readonly errorMessage = signal('');
  readonly selectedFile = signal<File | null>(null);
  readonly previewUrl = signal<string | null>(null);

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.errorMessage.set('');
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      this.errorMessage.set('La foto debe ser PNG, JPG, WEBP o GIF.');
      return;
    }
    if (file.size > MAX_BYTES) {
      this.errorMessage.set('La foto no puede superar 5 MB.');
      return;
    }
    this.selectedFile.set(file);
    this.previewUrl.set(URL.createObjectURL(file));
  }

  async submit(): Promise<void> {
    const file = this.selectedFile();
    if (!file || this.saving()) return;
    this.saving.set(true);
    this.errorMessage.set('');
    try {
      await this.authStore.updateProfilePhoto(file);
      this.toast.success('Foto de perfil actualizada.');
      this.dialogRef.close();
    } catch (error) {
      this.errorMessage.set(getErrorMessage(error, 'No se pudo actualizar la foto de perfil.'));
    } finally {
      this.saving.set(false);
    }
  }

  async remove(): Promise<void> {
    if (this.removing()) return;
    this.removing.set(true);
    this.errorMessage.set('');
    try {
      await this.authStore.deleteProfilePhoto();
      this.toast.success('Foto de perfil eliminada.');
      this.dialogRef.close();
    } catch (error) {
      this.errorMessage.set(getErrorMessage(error, 'No se pudo quitar la foto de perfil.'));
    } finally {
      this.removing.set(false);
    }
  }
}
