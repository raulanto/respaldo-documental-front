import { ChangeLogComponent } from '../../components/change-log/change-log';
import type { BlogChangeLogEntry } from '../../models/blog.models';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  AppButtonComponent,
  AppButtonToggleComponent,
  AppInputComponent,
  AppPageHeaderComponent,
  AppSelectComponent,
  AppSliderComponent,
  AppSlideToggleComponent,
  ConfirmService,
  ToastService,
} from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import { ThemeService } from '@core/services/theme.service';
import { BLOG_TEMPLATE_PRESETS, BlogTemplatePreset } from '../../models/blog-template-presets';
import {
  BlogTemplate,
  BlogTemplateColors,
  BlogTemplateHeadingStyle,
  BlogTemplateQuote,
  BlogTemplateTable,
  BlogTemplateValues,
  CONTENT_ALIGN_OPTIONS,
  ContentAlign,
  CreateBlogTemplateRequest,
  DENSITY_OPTIONS,
  HEADING_DECORATION_OPTIONS,
  HEADING_ALIGN_OPTIONS,
  BlogTemplateHeadingLevelStyle,
  HeadingAlign,
  HEADING_WEIGHT_OPTIONS,
  QUOTE_STYLE_OPTIONS,
  TABLE_COLOR_KEYS,
  TABLE_STYLE_OPTIONS,
  TEXT_ALIGN_OPTIONS,
  TEXT_TRANSFORM_OPTIONS,
  TemplateDensity,
  applyDensity,
  normalizeBlogTemplate,
  BlogTemplateFonts,
  BlogTemplateHeaderVisibility,
  BlogTemplateHeadingColors,
  BlogTemplateHeadingSizes,
  BlogTemplateSpacing,
  ESTADO_STYLE_OPTIONS,
  EstadoStyle,
  FONT_FAMILY_OPTIONS,
  FONT_ROLE_KEYS,
  HEADER_FIELD_KEYS,
  HEADER_STYLE_OPTIONS,
  HEADING_LEVELS,
  HeaderStyle,
  HeadingLevel,
  BlogTemplatePdfViewer,
  PDF_CONTENT_PRIORITY_OPTIONS,
  PDF_VIEWER_FIELD_KEYS,
  PDF_ZOOM_OPTIONS,
  PdfContentPriority,
  PdfZoom,
  TEMPLATE_COLOR_KEYS,
  TOC_POSITION_OPTIONS,
  TemplateColorKey,
  TemplateColorMode,
  TocPosition,
  blogTemplateStyleVars,
  createDefaultBlogTemplate,
} from '../../models/blog-template.models';
import { BlogTemplatesApi } from '../../services/blog-templates.api';
import { MarkdownPreview } from '../../components/markdown-preview/markdown-preview';
import { DocumentHeaderComponent } from '../../components/document-header/document-header';
import { DocumentStatusComponent } from '../../components/document-status/document-status';

const SAMPLE_MARKDOWN = `# Encabezado principal

Este es un párrafo de muestra para previsualizar tipografía, color e
interlineado tal como se vería en un documento publicado.

## Subtítulo de sección

- Primer punto de una lista
- Segundo punto con **énfasis**
- Tercer punto con [un enlace de ejemplo](#)

> Una cita destacada para revisar el color de acento y el fondo.

### Apartado interno

| Actividad | Responsable | Plazo |
| --- | --- | --- |
| Digitalizar expedientes | Archivo central | 5 días |
| Validar índices | Control documental | 2 días |
| Resguardar copias | Sistemas | 1 día |
| Auditar respaldo | Calidad | Mensual |

## Segunda sección

1. Paso numerado uno
2. Paso numerado dos

Más texto de relleno para que el espaciado entre párrafos y el ancho del
contenido se noten con claridad al mover los controles de la izquierda.`;

const SAMPLE_HEADER = {
  titulo: 'Procedimiento de respaldo documental',
  descripcion: 'Instrucciones para resguardar expedientes físicos y digitales.',
  codigo: 'PRO-001',
  tipoProceso: 'Operativo',
  macroproceso: 'Gestión documental',
  proceso: 'Resguardo documental',
  subproceso: 'Respaldo de expedientes',
  estado: 'Publicado',
};

const SAMPLE_CHANGE_LOG: BlogChangeLogEntry[] = [
  {
    versionId: 1,
    version: '1.0.0',
    fecha: '2026-01-15T00:00:00Z',
    responsable: 'Comité de Revisión',
    descripcion: 'Emisión inicial del documento.',
  },
  {
    versionId: 2,
    version: '1.1.0',
    fecha: '2026-06-02T00:00:00Z',
    responsable: 'Comité de Revisión',
    descripcion: 'Se actualiza el apartado de responsabilidades.',
  },
];

const SAMPLE_ESTADO = {
  aprobacion: 'Aprobado',
  version: 4,
  versionEstado: 'PUBLICADO',
  grupoRevisor: 'Comité de Revisión',
};

type SettingsTab =
  | 'general'
  | 'tipografia'
  | 'titulos'
  | 'colores'
  | 'tablas'
  | 'espaciado'
  | 'encabezado'
  | 'pdf'
  | 'avanzado';

interface SettingsTabDef {
  key: SettingsTab;
  label: string;
  icon: string;
  /** Parte de la muestra que se lleva a la vista al abrir la pestaña (null = inicio). */
  previewTarget: string | null;
}

const SETTINGS_TABS: SettingsTabDef[] = [
  { key: 'general', label: 'General', icon: 'tune', previewTarget: null },
  { key: 'tipografia', label: 'Tipografía', icon: 'text_fields', previewTarget: 'p' },
  { key: 'titulos', label: 'Títulos', icon: 'title', previewTarget: 'h2' },
  { key: 'colores', label: 'Colores', icon: 'palette', previewTarget: null },
  { key: 'tablas', label: 'Tablas y citas', icon: 'table_chart', previewTarget: 'table' },
  { key: 'espaciado', label: 'Espaciado', icon: 'format_line_spacing', previewTarget: 'ul' },
  { key: 'encabezado', label: 'Encabezado', icon: 'view_agenda', previewTarget: null },
  { key: 'pdf', label: 'Visor de PDF', icon: 'picture_as_pdf', previewTarget: null },
  { key: 'avanzado', label: 'Avanzado', icon: 'data_object', previewTarget: null },
];

/** Valor del selector que representa "plantilla nueva sin guardar". */
const NEW_TEMPLATE = '__nueva__';

@Component({
  selector: 'app-template-settings',
  imports: [
    FormsModule,
    NgTemplateOutlet,
    MatIconModule,
    AppButtonComponent,
    AppButtonToggleComponent,
    AppInputComponent,
    AppPageHeaderComponent,
    AppSelectComponent,
    AppSliderComponent,
    AppSlideToggleComponent,
    DocumentHeaderComponent,
    DocumentStatusComponent,
    MarkdownPreview,
    ChangeLogComponent,
  ],
  templateUrl: './template-settings.html',
  styleUrl: './template-settings.scss',
})
export class TemplateSettingsPage {
  private readonly api = inject(BlogTemplatesApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly theme = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly previewScroller = viewChild<ElementRef<HTMLElement>>('previewScroller');

  readonly tabs = SETTINGS_TABS;
  readonly newTemplateValue = NEW_TEMPLATE;
  readonly activeTab = signal<SettingsTab>('general');
  /** En pantallas angostas la vista previa puede plegarse para dar espacio a los controles. */
  readonly previewOpen = signal(true);

  readonly sampleMarkdown = SAMPLE_MARKDOWN;
  readonly sampleHeader = SAMPLE_HEADER;
  readonly sampleEstado = SAMPLE_ESTADO;
  readonly sampleChangeLog = SAMPLE_CHANGE_LOG;
  readonly headingLevels = HEADING_LEVELS;
  readonly colorKeys = TEMPLATE_COLOR_KEYS;
  readonly tableColorKeys = TABLE_COLOR_KEYS;
  readonly presets = BLOG_TEMPLATE_PRESETS;
  readonly densityOptions: SelectOption<TemplateDensity>[] = DENSITY_OPTIONS;
  readonly tableStyleOptions: SelectOption<BlogTemplateTable['estilo']>[] = TABLE_STYLE_OPTIONS;
  readonly textAlignOptions: SelectOption<BlogTemplateTable['encabezadoAlineacion']>[] = TEXT_ALIGN_OPTIONS;
  readonly textTransformOptions: SelectOption<BlogTemplateTable['encabezadoTransformacion']>[] =
    TEXT_TRANSFORM_OPTIONS;
  readonly headingDecorationOptions: SelectOption<BlogTemplateHeadingStyle['decoracion']>[] =
    HEADING_DECORATION_OPTIONS;
  readonly headingWeightOptions: SelectOption<number>[] = HEADING_WEIGHT_OPTIONS;
  readonly headingAlignOptions: SelectOption<HeadingAlign>[] = HEADING_ALIGN_OPTIONS;
  readonly headingLevelOptions: SelectOption<HeadingLevel>[] = HEADING_LEVELS.map((level) => ({
    value: level.key,
    label: level.key.toUpperCase(),
  }));
  /** Nivel de título cuyo estilo individual se edita. */
  readonly editingHeadingLevel = signal<HeadingLevel>('h1');
  readonly editingHeadingLevelLabel = computed(
    () => HEADING_LEVELS.find((level) => level.key === this.editingHeadingLevel())?.label ?? '',
  );
  readonly editingHeadingLevelStyle = computed(
    () => this.estiloTitulos().niveles[this.editingHeadingLevel()],
  );
  readonly contentAlignOptions: SelectOption<ContentAlign>[] = CONTENT_ALIGN_OPTIONS;
  readonly quoteStyleOptions: SelectOption<BlogTemplateQuote['estilo']>[] = QUOTE_STYLE_OPTIONS;
  readonly pxFormat = (value: number) => `${value}px`;
  readonly headerFieldKeys = HEADER_FIELD_KEYS;
  readonly pdfViewerFieldKeys = PDF_VIEWER_FIELD_KEYS;
  readonly pdfZoomOptions: SelectOption<PdfZoom>[] = PDF_ZOOM_OPTIONS;
  readonly pdfContentPriorityOptions: SelectOption<PdfContentPriority>[] = PDF_CONTENT_PRIORITY_OPTIONS;
  readonly headerStyleOptions: SelectOption<HeaderStyle>[] = HEADER_STYLE_OPTIONS;
  readonly estadoStyleOptions: SelectOption<EstadoStyle>[] = ESTADO_STYLE_OPTIONS;
  readonly fontRoleKeys = FONT_ROLE_KEYS;
  readonly fontFamilyOptions: SelectOption<string>[] = FONT_FAMILY_OPTIONS;
  readonly tocPositionOptions: SelectOption<TocPosition>[] = TOC_POSITION_OPTIONS;
  readonly colorModeOptions: SelectOption<TemplateColorMode>[] = [
    { value: 'claro', label: 'Modo claro' },
    { value: 'oscuro', label: 'Modo oscuro' },
  ];
  readonly remFormat = (value: number) => `${value.toFixed(2)}rem`;
  readonly ratioFormat = (value: number) => value.toFixed(2);
  readonly emFormat = (value: number) => `${value.toFixed(2)}em`;

  readonly templates = signal<BlogTemplate[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly listError = signal('');
  readonly formError = signal('');

  readonly editingId = signal<string | null>(null);

  /** Qué conjunto de colores se está editando/previsualizando ahora mismo. */
  readonly colorMode = signal<TemplateColorMode>(this.theme.darkMode() ? 'oscuro' : 'claro');

  private readonly defaults = createDefaultBlogTemplate();
  readonly nombre = signal(this.defaults.nombre);
  readonly mostrarIndice = signal(this.defaults.mostrarIndice);
  readonly tocPosition = signal<TocPosition>(this.defaults.tocPosition);
  readonly fuentes = signal<BlogTemplateFonts>(this.defaults.fuentes);
  readonly paragraphFontSize = signal(this.defaults.paragraphFontSize);
  readonly headings = signal<BlogTemplateHeadingSizes>(this.defaults.headings);
  readonly coloresClaro = signal<BlogTemplateColors>(this.defaults.coloresClaro);
  readonly coloresOscuro = signal<BlogTemplateColors>(this.defaults.coloresOscuro);
  readonly coloresEncabezadosClaro = signal<BlogTemplateHeadingColors>(this.defaults.coloresEncabezadosClaro);
  readonly coloresEncabezadosOscuro = signal<BlogTemplateHeadingColors>(this.defaults.coloresEncabezadosOscuro);
  readonly espaciado = signal<BlogTemplateSpacing>(this.defaults.espaciado);
  readonly encabezado = signal<BlogTemplateHeaderVisibility>(this.defaults.encabezado);
  readonly headerStyle = signal<HeaderStyle>(this.defaults.headerStyle);
  readonly estadoStyle = signal<EstadoStyle>(this.defaults.estadoStyle);
  readonly densidad = signal<TemplateDensity>(this.defaults.densidad);
  readonly tabla = signal<BlogTemplateTable>(this.defaults.tabla);
  readonly estiloTitulos = signal<BlogTemplateHeadingStyle>(this.defaults.estiloTitulos);
  readonly citas = signal<BlogTemplateQuote>(this.defaults.citas);
  readonly alineacionContenido = signal<ContentAlign>(this.defaults.alineacionContenido);
  readonly pdfViewer = signal<BlogTemplatePdfViewer>(this.defaults.pdfViewer);
  /** Preset aplicado por última vez (solo para resaltarlo en la interfaz). */
  readonly activePresetId = signal<string | null>(null);

  /** Configuración completa actual (sin nombre). */
  readonly currentValues = computed<BlogTemplateValues>(() => ({
    mostrarIndice: this.mostrarIndice(),
    tocPosition: this.tocPosition(),
    fuentes: this.fuentes(),
    paragraphFontSize: this.paragraphFontSize(),
    headings: this.headings(),
    coloresClaro: this.coloresClaro(),
    coloresOscuro: this.coloresOscuro(),
    coloresEncabezadosClaro: this.coloresEncabezadosClaro(),
    coloresEncabezadosOscuro: this.coloresEncabezadosOscuro(),
    espaciado: this.espaciado(),
    encabezado: this.encabezado(),
    headerStyle: this.headerStyle(),
    estadoStyle: this.estadoStyle(),
    densidad: this.densidad(),
    tabla: this.tabla(),
    estiloTitulos: this.estiloTitulos(),
    citas: this.citas(),
    alineacionContenido: this.alineacionContenido(),
    pdfViewer: this.pdfViewer(),
  }));

  /** Cuerpo exacto que se envía en `POST`/`PUT /api/blogs/plantillas`. */
  readonly request = computed<CreateBlogTemplateRequest>(() => ({
    nombre: this.nombre().trim(),
    ...this.currentValues(),
  }));
  readonly requestJson = computed(() => JSON.stringify(this.request(), null, 2));

  /** Último estado guardado (o el inicial de una plantilla nueva), para detectar cambios. */
  private readonly baseline = signal<CreateBlogTemplateRequest | null>(null);
  private readonly baselineJson = computed(() => JSON.stringify(this.baseline()));
  readonly isDirty = computed(
    () => this.baseline() !== null && this.baselineJson() !== JSON.stringify(this.request()),
  );

  private readonly nameTouched = signal(false);
  readonly nameError = computed(() =>
    this.nameTouched() && !this.nombre().trim() ? 'Escribe un nombre para la plantilla.' : null,
  );

  readonly editingTemplate = computed(
    () => this.templates().find((item) => item.id === this.editingId()) ?? null,
  );

  readonly templateOptions = computed<SelectOption<string>[]>(() => [
    ...(this.editingId() === null ? [{ value: NEW_TEMPLATE, label: 'Nueva plantilla (sin guardar)' }] : []),
    ...this.templates().map((template) => ({
      value: template.id,
      label: template.nombre,
      description: template.mostrarIndice ? 'Con índice' : 'Sin índice',
    })),
  ]);

  /** Colores del modo que se está editando ahora mismo (claro u oscuro). */
  readonly activeColors = computed(() =>
    this.colorMode() === 'oscuro' ? this.coloresOscuro() : this.coloresClaro(),
  );

  /** Color de títulos por nivel del modo que se está editando ahora mismo. */
  readonly activeHeadingColors = computed(() =>
    this.colorMode() === 'oscuro' ? this.coloresEncabezadosOscuro() : this.coloresEncabezadosClaro(),
  );

  readonly previewStyleVars = computed(() => ({
    ...blogTemplateStyleVars(this.currentValues(), this.colorMode()),
    // El fondo de la superficie de vista previa sigue el modo elegido, no el
    // tema real de la app — así se puede inspeccionar oscuro sin cambiarlo.
    background: this.colorMode() === 'oscuro' ? '#1b1b1f' : '#ffffff',
    'border-color': this.colorMode() === 'oscuro' ? '#3a3a3f' : '#e0e0e0',
  }));

  constructor() {
    this.markSaved();
    this.loadTemplates();
  }

  // ---- Pestañas ----

  selectTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
    this.revealInPreview(tab);
  }

  /** Flechas, Inicio y Fin mueven el foco entre pestañas (patrón ARIA de tabs). */
  onTabKeydown(event: KeyboardEvent): void {
    const index = this.tabs.findIndex((tab) => tab.key === this.activeTab());
    let next: number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % this.tabs.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + this.tabs.length) % this.tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = this.tabs.length - 1;
    else return;
    event.preventDefault();
    const tab = this.tabs[next];
    this.selectTab(tab.key);
    (event.currentTarget as HTMLElement).querySelector<HTMLElement>(`#template-tab-${tab.key}`)?.focus();
  }

  /** Lleva a la vista la parte de la muestra que afecta la pestaña abierta. */
  private revealInPreview(tab: SettingsTab): void {
    const target = this.tabs.find((item) => item.key === tab)?.previewTarget ?? null;
    afterNextRender(
      () => {
        const scroller = this.previewScroller()?.nativeElement;
        if (!scroller) return;
        const element = target
          ? scroller.querySelector<HTMLElement>(`.template-settings__preview-surface ${target}`)
          : null;
        const reduceMotion = scroller.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const top = element
          ? element.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 16
          : 0;
        scroller.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
      },
      { injector: this.injector },
    );
  }

  // ---- Selección de plantilla ----

  async selectTemplate(id: string | null): Promise<void> {
    if (!id || id === (this.editingId() ?? NEW_TEMPLATE)) return;
    if (id === NEW_TEMPLATE) {
      await this.requestNewTemplate();
      return;
    }
    const template = this.templates().find((item) => item.id === id);
    if (!template || !(await this.confirmLeave())) return;
    this.editTemplate(template);
  }

  async requestNewTemplate(): Promise<void> {
    if (!(await this.confirmLeave())) return;
    this.newTemplate();
  }

  discardChanges(): void {
    const baseline = this.baseline();
    if (!baseline) return;
    this.nombre.set(baseline.nombre);
    this.applyValues(baseline);
    this.activePresetId.set(null);
    this.nameTouched.set(false);
    this.formError.set('');
  }

  reloadTemplates(): void {
    this.loadTemplates();
  }

  private async confirmLeave(): Promise<boolean> {
    if (!this.isDirty()) return true;
    return this.confirm.ask({
      title: '¿Descartar cambios?',
      message: 'Hay cambios sin guardar en la plantilla actual. Si continúas se perderán.',
      confirmLabel: 'Descartar',
      color: 'error',
      icon: 'warning',
    });
  }

  private markSaved(): void {
    this.baseline.set(this.request());
    this.nameTouched.set(false);
  }

  updateHeadingSize(key: HeadingLevel, value: number): void {
    this.headings.update((sizes) => ({ ...sizes, [key]: value }));
  }

  updateFont(key: keyof BlogTemplateFonts, value: string): void {
    this.fuentes.update((fonts) => ({ ...fonts, [key]: value }));
  }

  updateColor(key: TemplateColorKey, value: string): void {
    const target = this.colorMode() === 'oscuro' ? this.coloresOscuro : this.coloresClaro;
    target.update((colors) => ({ ...colors, [key]: value }));
  }

  updateHeadingColor(key: HeadingLevel, value: string): void {
    const target =
      this.colorMode() === 'oscuro' ? this.coloresEncabezadosOscuro : this.coloresEncabezadosClaro;
    target.update((colors) => ({ ...colors, [key]: value }));
  }

  updateSpacing(key: keyof BlogTemplateSpacing, value: number): void {
    this.espaciado.update((spacing) => ({ ...spacing, [key]: value }));
  }

  toggleHeaderField(key: keyof BlogTemplateHeaderVisibility, value: boolean): void {
    this.encabezado.update((fields) => ({ ...fields, [key]: value }));
  }

  togglePdfViewerField<K extends keyof BlogTemplatePdfViewer>(key: K, value: BlogTemplatePdfViewer[K]): void {
    this.pdfViewer.update((fields) => ({ ...fields, [key]: value }));
  }

  updateTable<K extends keyof BlogTemplateTable>(key: K, value: BlogTemplateTable[K]): void {
    this.tabla.update((table) => ({ ...table, [key]: value }));
  }

  updateHeadingStyle<K extends keyof BlogTemplateHeadingStyle>(key: K, value: BlogTemplateHeadingStyle[K]): void {
    this.estiloTitulos.update((style) => ({ ...style, [key]: value }));
  }

  /** Cambia un aspecto del nivel de título seleccionado. */
  updateHeadingLevel<K extends keyof BlogTemplateHeadingLevelStyle>(
    key: K,
    value: BlogTemplateHeadingLevelStyle[K],
  ): void {
    const level = this.editingHeadingLevel();
    this.estiloTitulos.update((style) => ({
      ...style,
      niveles: { ...style.niveles, [level]: { ...style.niveles[level], [key]: value } },
    }));
  }

  /** Copia el estilo del nivel seleccionado a todos los niveles. */
  applyHeadingLevelToAll(): void {
    const source = this.editingHeadingLevelStyle();
    this.estiloTitulos.update((style) => ({
      ...style,
      niveles: Object.fromEntries(
        HEADING_LEVELS.map((level) => [level.key, { ...source }]),
      ) as BlogTemplateHeadingStyle['niveles'],
    }));
    this.toast.success('Estilo aplicado a todos los títulos.');
  }

  updateQuote<K extends keyof BlogTemplateQuote>(key: K, value: BlogTemplateQuote[K]): void {
    this.citas.update((quote) => ({ ...quote, [key]: value }));
  }

  /** Aplica un nivel de compactación a espaciado, márgenes de títulos y tablas. */
  applyDensityLevel(density: TemplateDensity): void {
    this.applyValues(applyDensity(this.currentValues(), density));
  }

  /** Carga un estilo predefinido; conserva el nombre salvo que sea el genérico u otro preset. */
  applyPreset(preset: BlogTemplatePreset): void {
    this.applyValues(preset.valores);
    this.activePresetId.set(preset.id);
    const nombre = this.nombre().trim();
    if (!nombre || nombre === this.defaults.nombre || this.presets.some((item) => item.nombre === nombre)) {
      this.nombre.set(preset.nombre);
    }
  }

  async copyRequestJson(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.requestJson());
      this.toast.success('JSON copiado al portapapeles.');
    } catch {
      this.toast.error('No se pudo copiar el JSON.');
    }
  }

  private applyValues(values: BlogTemplateValues): void {
    const v = normalizeBlogTemplate(values);
    this.mostrarIndice.set(v.mostrarIndice);
    this.tocPosition.set(v.tocPosition);
    this.fuentes.set(v.fuentes);
    this.paragraphFontSize.set(v.paragraphFontSize);
    this.headings.set(v.headings);
    this.coloresClaro.set(v.coloresClaro);
    this.coloresOscuro.set(v.coloresOscuro);
    this.coloresEncabezadosClaro.set(v.coloresEncabezadosClaro);
    this.coloresEncabezadosOscuro.set(v.coloresEncabezadosOscuro);
    this.espaciado.set(v.espaciado);
    this.encabezado.set(v.encabezado);
    this.headerStyle.set(v.headerStyle);
    this.estadoStyle.set(v.estadoStyle);
    this.densidad.set(v.densidad);
    this.tabla.set(v.tabla);
    this.estiloTitulos.set(v.estiloTitulos);
    this.citas.set(v.citas);
    this.alineacionContenido.set(v.alineacionContenido);
    this.pdfViewer.set(v.pdfViewer);
  }

  newTemplate(): void {
    const defaults = createDefaultBlogTemplate();
    this.editingId.set(null);
    this.activePresetId.set(null);
    this.nombre.set(defaults.nombre);
    this.applyValues(defaults);
    this.formError.set('');
    this.markSaved();
  }

  editTemplate(template: BlogTemplate): void {
    this.editingId.set(template.id);
    this.activePresetId.set(null);
    this.nombre.set(template.nombre);
    // Plantillas guardadas antes de agregar estas secciones se completan con valores por omisión.
    this.applyValues(normalizeBlogTemplate(template));
    this.formError.set('');
    this.markSaved();
  }

  save(): void {
    if (this.saving()) return;
    const nombre = this.nombre().trim();
    if (!nombre) {
      this.nameTouched.set(true);
      this.formError.set('');
      return;
    }

    const request = this.request();

    this.saving.set(true);
    this.formError.set('');
    const editingId = this.editingId();
    const request$ = editingId ? this.api.update(editingId, request) : this.api.create(request);
    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.formError.set(response.message || 'No se pudo guardar la plantilla.');
            return;
          }
          this.toast.success(editingId ? 'Plantilla actualizada.' : 'Plantilla creada.');
          this.editingId.set(response.data.id);
          this.markSaved();
          this.loadTemplates();
        },
        error: () => this.formError.set('No se pudo guardar la plantilla. Inténtalo nuevamente.'),
      });
  }

  async deleteTemplate(template: BlogTemplate): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Eliminar plantilla?',
      message: `Se eliminará «${template.nombre}». Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      color: 'error',
      icon: 'delete_outline',
    });
    if (!confirmed) return;

    this.api
      .delete(template.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.toast.error(response.message || 'No se pudo eliminar la plantilla.');
            return;
          }
          this.toast.success('Plantilla eliminada.');
          if (this.editingId() === template.id) this.newTemplate();
          this.loadTemplates();
        },
        error: () => this.toast.error('No se pudo eliminar la plantilla.'),
      });
  }

  private loadTemplates(): void {
    this.loading.set(true);
    this.listError.set('');
    this.api
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.listError.set(response.message || 'No se pudieron cargar las plantillas.');
            return;
          }
          this.templates.set(response.data);
        },
        error: () => this.listError.set('No se pudieron cargar las plantillas. Inténtalo nuevamente.'),
      });
  }
}
