import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterOutlet } from '@angular/router';
import { DarkBtn } from '@shared/components/dark-btn/dark-btn';

/**
 * Layout mínimo para leer un contenido sin entrar al panel: enlaces compartidos
 * (`/blog/compartido/:token`), invitaciones (`/blog/invitacion/:token`) y lectura por slug.
 * No muestra menú, perfil ni navegación del dashboard.
 */
@Component({
  selector: 'app-public-reader-layout',
  imports: [RouterOutlet, MatIconModule, DarkBtn],
  template: `
    <div class="public-reader">
      <header class="public-reader__header">
        <div class="public-reader__brand">
          <mat-icon aria-hidden="true">description</mat-icon>
          <span>Centro de Integridad Operativa</span>
        </div>
        <app-dark-btn />
      </header>

      <main class="public-reader__content">
        <router-outlet />
      </main>

      <footer class="public-reader__footer">
        Documento compartido · Centro de Integridad Operativa
      </footer>
    </div>
  `,
  styles: `
    .public-reader {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
      /* La línea de progreso y el índice lateral se pegan justo debajo del encabezado fijo. */
      --public-reader-header-height: 3.5rem;
      --reading-bar-top: var(--public-reader-header-height);
      background: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
    }

    .public-reader__header {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      box-sizing: border-box;
      height: var(--public-reader-header-height);
      padding: 0 0.5rem 0 1rem;
      background: var(--mat-sys-surface-container);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }

    .public-reader__brand {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      min-width: 0;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--mat-sys-primary);
    }

    .public-reader__brand span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .public-reader__content {
      flex: 1;
      width: 100%;
      min-width: 0;
      overflow-x: clip;
      padding: 1rem;
      box-sizing: border-box;
    }

    .public-reader__footer {
      padding: 1rem;
      text-align: center;
      font-size: 0.8125rem;
      color: var(--mat-sys-on-surface-variant);
      border-top: 1px solid var(--mat-sys-outline-variant);
    }
  `,
})
export class PublicReaderLayout {}
