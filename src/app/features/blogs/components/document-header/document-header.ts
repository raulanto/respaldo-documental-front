import { Component, computed, input } from '@angular/core';
import { AppBadgeComponent } from '@shared/ui';
import {
  BlogTemplateHeaderVisibility,
  DEFAULT_HEADER_VISIBILITY,
  HeaderStyle,
} from '../../models/blog-template.models';

/**
 * Renderiza el bloque de encabezado (código/tipo de proceso/macroproceso/proceso/
 * subproceso + título + descripción) con el estilo elegido en la plantilla.
 * Usado tanto en el diseñador de plantillas (con datos de muestra) como en
 * la lectura real de un blog (con los datos reales del documento), para que
 * ambos queden exactamente iguales.
 */
@Component({
  selector: 'app-document-header',
  imports: [AppBadgeComponent],
  templateUrl: './document-header.html',
  styleUrl: './document-header.scss',
})
export class DocumentHeaderComponent {
  readonly variant = input<HeaderStyle>('tarjeta');
  readonly visibility = input<BlogTemplateHeaderVisibility>(DEFAULT_HEADER_VISIBILITY);
  readonly titulo = input<string | null>(null);
  readonly descripcion = input<string | null>(null);
  readonly codigo = input<string | null>(null);
  readonly tipoProceso = input<string | null>(null);
  readonly macroproceso = input<string | null>(null);
  readonly proceso = input<string | null>(null);
  readonly subproceso = input<string | null>(null);

  readonly visibleClassificationFields = computed(() => {
    const visible = this.visibility();
    const fields: { label: string; value: string }[] = [];
    if (visible.codigo && this.codigo()) fields.push({ label: 'Código', value: this.codigo()! });
    if (visible.tipoProceso && this.tipoProceso()) {
      fields.push({ label: 'Tipo de proceso', value: this.tipoProceso()! });
    }
    if (visible.macroproceso && this.macroproceso()) {
      fields.push({ label: 'Macroproceso', value: this.macroproceso()! });
    }
    if (visible.proceso && this.proceso()) {
      fields.push({ label: 'Proceso', value: this.proceso()! });
    }
    if (visible.subproceso && this.subproceso()) {
      fields.push({ label: 'Subproceso', value: this.subproceso()! });
    }
    return fields;
  });

  readonly classificationSummary = computed(() =>
    this.visibleClassificationFields()
      .map((field) => field.value)
      .join(' · '),
  );

  readonly showTitulo = computed(() => this.visibility().titulo && !!this.titulo());
  readonly showDescripcion = computed(() => this.visibility().descripcion && !!this.descripcion());
}
