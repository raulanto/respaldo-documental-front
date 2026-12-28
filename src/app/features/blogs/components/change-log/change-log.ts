import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import type { BlogChangeLogEntry } from '../../models/blog.models';

/**
 * Tabla de control de cambios del documento: versión, fecha, responsable y descripción de la
 * modificación. Usa las variables de tabla de la plantilla (`--blog-template-table-*`) cuando existen.
 */
@Component({
  selector: 'app-change-log',
  imports: [DatePipe],
  template: `
    <section class="change-log" aria-labelledby="change-log-title">
      <h2 id="change-log-title" class="change-log__title">Control de cambios</h2>
      <div class="change-log__scroll">
        <table class="change-log__table">
          <thead>
            <tr>
              <th scope="col">Versión</th>
              <th scope="col">Fecha</th>
              <th scope="col">Responsable</th>
              <th scope="col">Descripción de la modificación</th>
            </tr>
          </thead>
          <tbody>
            @for (entry of entries(); track entry.versionId) {
              <tr>
                <td class="change-log__version">{{ entry.version }}</td>
                <td>
                  <time [attr.datetime]="entry.fecha">{{ entry.fecha | date: 'dd/MM/yyyy' }}</time>
                </td>
                <td>{{ entry.responsable || '—' }}</td>
                <td class="change-log__description">{{ entry.descripcion || '—' }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .change-log {
      display: block;
      margin: 1.25rem 0 1.75rem;
    }
    .change-log__title {
      margin: 0 0 0.75rem;
      font-size: 1.15rem;
      font-weight: 700;
    }
    .change-log__scroll {
      overflow-x: auto;
    }
    .change-log__table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9rem;
    }
    .change-log__table th,
    .change-log__table td {
      padding: 0.55rem 0.75rem;
      border: 1px solid var(--blog-template-table-border, var(--mat-sys-outline-variant));
      text-align: left;
      vertical-align: top;
    }
    .change-log__table th {
      background: var(--blog-template-table-header-bg, var(--mat-sys-surface-container-high));
      color: var(--blog-template-table-header-color, var(--mat-sys-on-surface));
      font-weight: var(--blog-template-table-header-weight, 700);
      white-space: nowrap;
    }
    .change-log__version {
      font-weight: 600;
      white-space: nowrap;
    }
    .change-log__description {
      white-space: pre-line;
      min-width: 14rem;
    }
  `,
})
export class ChangeLogComponent {
  readonly entries = input.required<readonly BlogChangeLogEntry[]>();
}
