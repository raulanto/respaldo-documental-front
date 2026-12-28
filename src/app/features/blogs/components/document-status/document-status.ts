import { Component, computed, input } from '@angular/core';
import { AppBadgeComponent, AppCardComponent } from '@shared/ui';
import type { BadgeColor } from '@shared/ui';
import { EstadoStyle } from '../../models/blog-template.models';

/**
 * Bloque "Estado del documento" (aprobación, versión, grupo revisor) con el
 * estilo elegido en la plantilla. Compartido entre el diseñador de
 * plantillas (datos de muestra) y la lectura real de un blog. Solo el estilo
 * "tarjeta" va envuelto en su propia `app-card` con encabezado — los otros 4
 * son deliberadamente más integrados/sin tarjeta, así que esa envoltura vive
 * aquí adentro y no en cada página que lo use.
 */
@Component({
  selector: 'app-document-status',
  imports: [AppBadgeComponent, AppCardComponent],
  templateUrl: './document-status.html',
  styleUrl: './document-status.scss',
})
export class DocumentStatusComponent {
  readonly variant = input<EstadoStyle>('tarjeta');
  readonly aprobacionLabel = input.required<string>();
  readonly aprobacionColor = input<BadgeColor>('success');
  readonly version = input<number | string | null>(null);
  readonly versionEstadoLabel = input<string | null>(null);
  readonly versionColor = input<BadgeColor>('neutral');
  readonly grupoRevisor = input<string | null>(null);

  readonly versionBadgeLabel = computed(() => {
    const version = this.version();
    if (version === null) return null;
    const estado = this.versionEstadoLabel();
    return estado ? `Versión ${version} · ${estado}` : `Versión ${version}`;
  });
}
