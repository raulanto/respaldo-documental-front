import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { AccountPanelComponent } from '@shared/components/account-panel/account-panel.component';
import { AuthStore } from '@core/store/auth.store';
import { SidenavService } from '@shared/services/sidenav.service';

@Component({
  selector: 'app-profile-card',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatDialogModule, MatButtonModule, MatTooltipModule],
  templateUrl: './profile-card.component.html',
  styleUrl: './profile-card.component.css'
})
export class ProfileCardComponent {
  private dialog = inject(MatDialog);
  private authStore = inject(AuthStore);
  public sidenavService = inject(SidenavService);

  readonly currentUser = computed(() => this.authStore.user());
  readonly initial = computed(() => this.currentUser()?.nombreUsuario?.trim().charAt(0).toUpperCase() || 'U');

  openAccountPanel(): void {
    const currentUser = this.authStore.user();
    if (!currentUser) return;

    this.dialog.open(AccountPanelComponent, {
      data: { user: currentUser },
      width: '380px',
      panelClass: 'account-panel-dialog',
    });
  }
}
