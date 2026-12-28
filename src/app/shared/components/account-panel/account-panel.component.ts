import { Component, inject, signal } from '@angular/core';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { Router } from '@angular/router';
import { AppAvatarComponent, AppBadgeComponent, AppButtonComponent } from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';
import { UserProfile } from '@core/models/auth.model';
import { ChangePasswordDialogComponent } from '@shared/components/change-password-dialog/change-password-dialog.component';
import { ChangeUsernameDialogComponent } from '@shared/components/change-username-dialog/change-username-dialog.component';
import { ChangePhotoDialogComponent } from '@shared/components/change-photo-dialog/change-photo-dialog.component';

export interface AccountPanelData {
  user: UserProfile;
}

/**
 * Panel de cuenta estilo "cuenta de Google": correo, avatar, estado de
 * verificación/rol y cerrar sesión. Se abre desde ProfileCardComponent con
 * MatDialog, pasando el usuario autenticado real (AuthService.currentUser()).
 */
@Component({
  selector: 'app-account-panel',
  standalone: true,
  imports: [MatDialogModule, MatIconModule, MatDividerModule, AppAvatarComponent, AppButtonComponent],
  templateUrl: './account-panel.component.html',
  styleUrl: './account-panel.component.css',
})
export class AccountPanelComponent {
  private readonly dialogRef = inject(MatDialogRef<AccountPanelComponent>);
  private readonly dialog = inject(MatDialog);
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly data = inject<AccountPanelData>(MAT_DIALOG_DATA);

  public readonly user = this.data.user;
  public readonly displayName: string;
  public readonly loggingOut = signal(false);
  /** Perfil en vivo: se actualiza al cambiar el nombre de usuario sin cerrar el panel. */
  public readonly currentUser = this.authStore.user;

  constructor() {
    const localPart = this.user.correo.split('@')[0] ?? '';
    this.displayName = localPart.charAt(0).toUpperCase() + localPart.slice(1);
  }

  openChangePhoto(): void {
    this.dialog.open(ChangePhotoDialogComponent, {
      width: '24rem',
      maxWidth: 'calc(100vw - 1rem)',
      autoFocus: 'first-tabbable',
    });
  }

  openChangeUsername(): void {
    this.dialog.open(ChangeUsernameDialogComponent, {
      width: '28rem',
      maxWidth: 'calc(100vw - 1rem)',
      autoFocus: 'first-tabbable',
    });
  }

  openChangePassword(): void {
    this.dialog.open(ChangePasswordDialogComponent, {
      width: '28rem',
      maxWidth: 'calc(100vw - 1rem)',
      autoFocus: 'first-tabbable',
    });
  }

  async logout(): Promise<void> {
    this.loggingOut.set(true);
    try {
      await this.authStore.logout();
      this.dialogRef.close('logged-out');
      await this.router.navigate(['/auth/login']);
    } finally {
      this.loggingOut.set(false);
    }
  }
}
