export type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
export type TemplateColorKey =
  | 'texto'
  | 'enlaces'
  | 'acento'
  | 'primario'
  | 'tablaEncabezadoFondo'
  | 'tablaEncabezadoTexto'
  | 'tablaBorde'
  | 'tablaFilaAlterna'
  | 'citaFondo';
export type TemplateColorMode = 'claro' | 'oscuro';
export type TocPosition = 'lateral' | 'superior' | 'dividido';
export type HeaderStyle = 'tarjeta' | 'minimo' | 'insignias' | 'banner' | 'centrado';
export type EstadoStyle = 'tarjeta' | 'compacta' | 'apilada' | 'minimo' | 'banner';
export type TemplateDensity = 'compacta' | 'normal' | 'amplia';
export type TableStyle = 'cuadricula' | 'rayada' | 'horizontal' | 'minima' | 'tarjeta';
export type TextAlign = 'izquierda' | 'centro' | 'derecha';
/** Alineación general del contenido del documento. */
export type ContentAlign = TextAlign | 'justificado';
export type TextTransform = 'ninguna' | 'mayusculas' | 'capitalizar';
export type HeadingDecoration = 'ninguna' | 'subrayado' | 'barra' | 'fondo';
/** Alineación de un nivel de título; `heredar` sigue la alineación general del contenido. */
export type HeadingAlign = 'heredar' | TextAlign;
export type QuoteStyle = 'barra' | 'tarjeta' | 'minima' | 'destacada';

export interface BlogTemplateHeadingSizes extends Record<HeadingLevel, number> {}
export interface BlogTemplateHeadingColors extends Record<HeadingLevel, string> {}
export interface BlogTemplateColors extends Record<TemplateColorKey, string> {}

export interface BlogTemplateSpacing {
  interlineado: number;
  espacioParrafo: number;
  anchoContenido: number;
  /** Separación vertical entre bloques: listas, citas, tablas, código e imágenes (em). */
  espacioBloques: number;
  /** Separación entre elementos de una lista (em). */
  espacioListas: number;
  /** Sangría de las listas (em). */
  sangriaListas: number;
}

/** Estilo de las tablas Markdown. */
export interface BlogTemplateTable {
  estilo: TableStyle;
  densidad: TemplateDensity;
  /** rem */
  tamanoFuente: number;
  /** px */
  grosorBorde: number;
  /** rem */
  radioBorde: number;
  anchoCompleto: boolean;
  resaltarFila: boolean;
  encabezadoNegrita: boolean;
  encabezadoTransformacion: TextTransform;
  encabezadoAlineacion: TextAlign;
}

/** Estilo común de los títulos (h1–h6) del contenido. */
export interface BlogTemplateHeadingStyle {
  pesoFuente: number;
  alturaLinea: number;
  /** em */
  espaciadoLetras: number;
  transformacion: TextTransform;
  /** em */
  margenSuperior: number;
  /** em */
  margenInferior: number;
  /** Decoración aplicada a H1 y H2. */
  decoracion: HeadingDecoration;
  /** Numera H2 y H3 automáticamente (1., 1.1, …). */
  numeracion: boolean;
  /**
   * Estilo propio de cada nivel. Las plantillas guardadas antes no lo traen: se deriva de
   * los valores generales de arriba, así se siguen viendo igual.
   */
  niveles: BlogTemplateHeadingLevels;
}

/** Estilo individual de un nivel de título (h1–h6). */
export interface BlogTemplateHeadingLevelStyle {
  pesoFuente: number;
  transformacion: TextTransform;
  decoracion: HeadingDecoration;
  alineacion: HeadingAlign;
  cursiva: boolean;
}

export interface BlogTemplateHeadingLevels extends Record<HeadingLevel, BlogTemplateHeadingLevelStyle> {}

const ALL_HEADING_LEVELS: HeadingLevel[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

/** Estilo de un nivel a partir de los valores generales (compatibilidad con plantillas previas). */
export function deriveHeadingLevelStyle(
  general: Pick<BlogTemplateHeadingStyle, 'pesoFuente' | 'transformacion' | 'decoracion'>,
  level: HeadingLevel,
): BlogTemplateHeadingLevelStyle {
  return {
    pesoFuente: general.pesoFuente,
    transformacion: general.transformacion,
    // Antes la decoración solo se aplicaba a Título 1 y 2.
    decoracion: level === 'h1' || level === 'h2' ? general.decoracion : 'ninguna',
    alineacion: 'heredar',
    cursiva: false,
  };
}

/** Completa los niveles que falten (o todos) a partir de los valores generales. */
export function completeHeadingLevels(
  general: Pick<BlogTemplateHeadingStyle, 'pesoFuente' | 'transformacion' | 'decoracion'>,
  levels?: Partial<Record<HeadingLevel, Partial<BlogTemplateHeadingLevelStyle>>> | null,
): BlogTemplateHeadingLevels {
  return Object.fromEntries(
    ALL_HEADING_LEVELS.map((level) => [
      level,
      { ...deriveHeadingLevelStyle(general, level), ...(levels?.[level] ?? {}) },
    ]),
  ) as BlogTemplateHeadingLevels;
}

export interface BlogTemplateQuote {
  estilo: QuoteStyle;
  cursiva: boolean;
}

export interface BlogTemplateHeaderVisibility {
  titulo: boolean;
  descripcion: boolean;
  codigo: boolean;
  tipoProceso: boolean;
  macroproceso: boolean;
  proceso: boolean;
  subproceso: boolean;
  estado: boolean;
  /** Tabla de control de cambios al final del documento. */
  controlCambios: boolean;
}

export interface BlogTemplateFonts {
  titulo: string;
  subtitulo: string;
  contenido: string;
}

/** Nivel de acercamiento con el que abre el visor de PDF. */
export type PdfZoom = 'auto' | 'page-fit' | 'page-width' | '75' | '100' | '125' | '150' | '200';

/** Qué contenido se muestra al entrar, cuando el documento tiene Markdown y PDF a la vez. */
export type PdfContentPriority = 'pdf' | 'markdown';

/** Controles del visor de PDF (ngx-extended-pdf-viewer) para documentos con `contenidoPdfUrl`. */
export interface BlogTemplatePdfViewer {
  /**
   * Con Markdown y PDF a la vez, cuál se muestra primero; quien lee puede cambiar a
   * la otra pestaña. Con solo uno de los dos, se muestra ese y no hay pestañas.
   */
  contenidoInicial: PdfContentPriority;
  /** Barra de herramientas del visor (sin ella, el resto de los botones no aplica). */
  mostrarBarraHerramientas: boolean;
  permitirImprimir: boolean;
  permitirDescargar: boolean;
  /** Desactivarlo quita la capa de texto: tampoco se puede buscar dentro del PDF. */
  permitirCopiarTexto: boolean;
  /**
   * Índice (marcadores) embebido en el propio PDF, si lo tiene; se extrae del documento,
   * no es una opción más del visor, por eso va fuera de `PDF_VIEWER_FIELD_KEYS`.
   */
  mostrarIndice: boolean;
  mostrarBuscador: boolean;
  permitirRotar: boolean;
  mostrarControlesZoom: boolean;
  /** Número de página y botones anterior/siguiente/primera/última. */
  mostrarNavegacionPaginas: boolean;
  /** Modo presentación (pantalla completa tipo diapositivas) de pdf.js. */
  permitirModoPresentacion: boolean;
  zoomInicial: PdfZoom;
}

export interface BlogTemplate {
  id: string;
  nombre: string;
  mostrarIndice: boolean;
  tocPosition: TocPosition;
  fuentes: BlogTemplateFonts;
  paragraphFontSize: number;
  headings: BlogTemplateHeadingSizes;
  coloresClaro: BlogTemplateColors;
  coloresOscuro: BlogTemplateColors;
  coloresEncabezadosClaro: BlogTemplateHeadingColors;
  coloresEncabezadosOscuro: BlogTemplateHeadingColors;
  espaciado: BlogTemplateSpacing;
  encabezado: BlogTemplateHeaderVisibility;
  headerStyle: HeaderStyle;
  estadoStyle: EstadoStyle;
  /** Último nivel de compactación aplicado (informativo; los valores reales están en cada sección). */
  densidad: TemplateDensity;
  tabla: BlogTemplateTable;
  estiloTitulos: BlogTemplateHeadingStyle;
  citas: BlogTemplateQuote;
  /** Alineación general de todo el contenido (párrafos, listas, títulos y citas). */
  alineacionContenido: ContentAlign;
  /** Solo aplica a documentos con PDF adjunto (p. ej. Circulares) en vez de Markdown. */
  pdfViewer: BlogTemplatePdfViewer;
  creadoEn: string;
  actualizadoEn: string;
}

export type CreateBlogTemplateRequest = Omit<BlogTemplate, 'id' | 'creadoEn' | 'actualizadoEn'>;
export type UpdateBlogTemplateRequest = CreateBlogTemplateRequest;
/** Todo lo configurable de una plantilla salvo su nombre. */
export type BlogTemplateValues = Omit<CreateBlogTemplateRequest, 'nombre'>;

export const HEADING_LEVELS: { key: HeadingLevel; label: string }[] = [
  { key: 'h1', label: 'Título 1' },
  { key: 'h2', label: 'Título 2' },
  { key: 'h3', label: 'Título 3' },
  { key: 'h4', label: 'Título 4' },
  { key: 'h5', label: 'Título 5' },
  { key: 'h6', label: 'Título 6' },
];

export const TEMPLATE_COLOR_KEYS: { key: TemplateColorKey; label: string }[] = [
  { key: 'texto', label: 'Texto' },
  { key: 'enlaces', label: 'Enlaces' },
  { key: 'acento', label: 'Acento (citas y viñetas)' },
  { key: 'primario', label: 'Primario (banners)' },
  { key: 'citaFondo', label: 'Fondo de citas' },
];

export const TABLE_COLOR_KEYS: { key: TemplateColorKey; label: string }[] = [
  { key: 'tablaEncabezadoFondo', label: 'Fondo del encabezado' },
  { key: 'tablaEncabezadoTexto', label: 'Texto del encabezado' },
  { key: 'tablaBorde', label: 'Bordes' },
  { key: 'tablaFilaAlterna', label: 'Filas alternas / resaltado' },
];

export const TOC_POSITION_OPTIONS: { value: TocPosition; label: string }[] = [
  { value: 'lateral', label: 'A un costado' },
  { value: 'superior', label: 'Arriba del contenido' },
  { value: 'dividido', label: 'Dividido (índice, contenido y subíndice)' },
];

/** Limitadas a fuentes que ya carga la app (sin agregar dependencias nuevas). */
export const FONT_FAMILY_OPTIONS: { value: string; label: string }[] = [
  { value: '"Stack Sans Headline", sans-serif', label: 'Stack Sans Headline (marca)' },
  { value: 'Roboto, sans-serif', label: 'Roboto' },
  { value: 'Georgia, "Times New Roman", serif', label: 'Serif clásica' },
  { value: 'system-ui, sans-serif', label: 'Sans del sistema' },
  { value: '"Courier New", monospace', label: 'Monoespaciada' },
  // Fuentes del sistema operativo: no agregan descargas ni dependencias.
  { value: 'Verdana, Geneva, sans-serif', label: 'Humanista (Verdana)' },
  { value: '"Trebuchet MS", sans-serif', label: 'Moderna amigable (Trebuchet)' },
  { value: '"Palatino Linotype", "Book Antiqua", Palatino, serif', label: 'Serif elegante (Palatino)' },
  { value: '"Garamond", "EB Garamond", serif', label: 'Serif editorial (Garamond)' },
  { value: 'Consolas, Menlo, monospace', label: 'Monoespaciada moderna (Consolas)' },
  { value: 'Tahoma, Geneva, sans-serif', label: 'Sans corporativa (Tahoma)' },
];

export const FONT_ROLE_KEYS: { key: keyof BlogTemplateFonts; label: string }[] = [
  { key: 'titulo', label: 'Título' },
  { key: 'subtitulo', label: 'Subtítulos' },
  { key: 'contenido', label: 'Contenido (cuerpo)' },
];

export const HEADER_STYLE_OPTIONS: { value: HeaderStyle; label: string }[] = [
  { value: 'tarjeta', label: 'Tarjeta (cuadrícula de datos)' },
  { value: 'minimo', label: 'Mínimo (línea simple)' },
  { value: 'insignias', label: 'Insignias de color' },
  { value: 'banner', label: 'Banner destacado' },
  { value: 'centrado', label: 'Centrado' },
];

export const ESTADO_STYLE_OPTIONS: { value: EstadoStyle; label: string }[] = [
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'compacta', label: 'Compacta (en línea)' },
  { value: 'apilada', label: 'Insignias apiladas' },
  { value: 'minimo', label: 'Mínimo (solo texto)' },
  { value: 'banner', label: 'Banner destacado' },
];

export const DENSITY_OPTIONS: { value: TemplateDensity; label: string }[] = [
  { value: 'compacta', label: 'Compacta' },
  { value: 'normal', label: 'Normal' },
  { value: 'amplia', label: 'Amplia' },
];

export const TABLE_STYLE_OPTIONS: { value: TableStyle; label: string }[] = [
  { value: 'cuadricula', label: 'Cuadrícula (todos los bordes)' },
  { value: 'rayada', label: 'Filas alternas (cebra)' },
  { value: 'horizontal', label: 'Solo líneas horizontales' },
  { value: 'minima', label: 'Mínima (solo línea del encabezado)' },
  { value: 'tarjeta', label: 'Tarjeta (contorno redondeado)' },
];

export const CONTENT_ALIGN_OPTIONS: { value: ContentAlign; label: string }[] = [
  { value: 'izquierda', label: 'Izquierda' },
  { value: 'centro', label: 'Centro' },
  { value: 'derecha', label: 'Derecha' },
  { value: 'justificado', label: 'Justificado' },
];

export const TEXT_ALIGN_OPTIONS: { value: TextAlign; label: string }[] = [
  { value: 'izquierda', label: 'Izquierda' },
  { value: 'centro', label: 'Centro' },
  { value: 'derecha', label: 'Derecha' },
];

export const TEXT_TRANSFORM_OPTIONS: { value: TextTransform; label: string }[] = [
  { value: 'ninguna', label: 'Normal' },
  { value: 'mayusculas', label: 'MAYÚSCULAS' },
  { value: 'capitalizar', label: 'Capitalizar' },
];

export const HEADING_DECORATION_OPTIONS: { value: HeadingDecoration; label: string }[] = [
  { value: 'ninguna', label: 'Sin decoración' },
  { value: 'subrayado', label: 'Línea inferior' },
  { value: 'barra', label: 'Barra lateral' },
  { value: 'fondo', label: 'Fondo de color' },
];

export const HEADING_ALIGN_OPTIONS: { value: HeadingAlign; label: string }[] = [
  { value: 'heredar', label: 'Como el contenido' },
  { value: 'izquierda', label: 'Izquierda' },
  { value: 'centro', label: 'Centro' },
  { value: 'derecha', label: 'Derecha' },
];

export const QUOTE_STYLE_OPTIONS: { value: QuoteStyle; label: string }[] = [
  { value: 'barra', label: 'Barra lateral' },
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'minima', label: 'Mínima' },
  { value: 'destacada', label: 'Destacada (texto grande)' },
];

export const HEADING_WEIGHT_OPTIONS: { value: number; label: string }[] = [
  { value: 400, label: 'Normal (400)' },
  { value: 500, label: 'Media (500)' },
  { value: 600, label: 'Semi negrita (600)' },
  { value: 700, label: 'Negrita (700)' },
  { value: 800, label: 'Extra negrita (800)' },
];

/** Lo que se ve cuando un blog no tiene `plantillaId` (comportamiento actual, sin cambios). */
export const DEFAULT_HEADER_VISIBILITY: BlogTemplateHeaderVisibility = {
  titulo: true,
  descripcion: true,
  codigo: true,
  tipoProceso: true,
  macroproceso: true,
  proceso: true,
  subproceso: true,
  estado: true,
  controlCambios: true,
};

/** Visor de PDF sin restricciones: lo que ve hoy cualquier documento sin plantilla. */
export const DEFAULT_PDF_VIEWER: BlogTemplatePdfViewer = {
  contenidoInicial: 'pdf',
  mostrarBarraHerramientas: true,
  permitirImprimir: true,
  permitirDescargar: true,
  permitirCopiarTexto: true,
  mostrarIndice: true,
  mostrarBuscador: true,
  permitirRotar: true,
  mostrarControlesZoom: true,
  mostrarNavegacionPaginas: true,
  permitirModoPresentacion: true,
  zoomInicial: 'auto',
};

export const PDF_VIEWER_FIELD_KEYS: { key: keyof BlogTemplatePdfViewer; label: string; hint?: string }[] = [
  { key: 'mostrarBarraHerramientas', label: 'Barra de herramientas', hint: 'Sin ella se ocultan todos los botones de abajo.' },
  { key: 'permitirImprimir', label: 'Permitir imprimir' },
  { key: 'permitirDescargar', label: 'Permitir descargar' },
  { key: 'permitirCopiarTexto', label: 'Permitir copiar texto', hint: 'Al desactivarlo tampoco se puede buscar dentro del PDF.' },
  { key: 'mostrarBuscador', label: 'Mostrar buscador' },
  { key: 'permitirRotar', label: 'Permitir rotar páginas' },
  { key: 'mostrarControlesZoom', label: 'Mostrar controles de zoom' },
  { key: 'mostrarNavegacionPaginas', label: 'Mostrar navegación de páginas', hint: 'Número de página y botones anterior/siguiente.' },
  { key: 'permitirModoPresentacion', label: 'Permitir modo presentación' },
];

export const PDF_CONTENT_PRIORITY_OPTIONS: { value: PdfContentPriority; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'markdown', label: 'Texto (Markdown)' },
];

export const PDF_ZOOM_OPTIONS: { value: PdfZoom; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'page-width', label: 'Ajustar al ancho' },
  { value: 'page-fit', label: 'Ajustar a la página' },
  { value: '75', label: '75%' },
  { value: '100', label: '100%' },
  { value: '125', label: '125%' },
  { value: '150', label: '150%' },
  { value: '200', label: '200%' },
];

export const HEADER_FIELD_KEYS: { key: keyof BlogTemplateHeaderVisibility; label: string }[] = [
  { key: 'titulo', label: 'Título' },
  { key: 'descripcion', label: 'Descripción' },
  { key: 'codigo', label: 'Código' },
  { key: 'tipoProceso', label: 'Tipo de proceso' },
  { key: 'macroproceso', label: 'Macroproceso' },
  { key: 'proceso', label: 'Proceso' },
  { key: 'subproceso', label: 'Subproceso' },
  { key: 'estado', label: 'Estado del documento' },
  { key: 'controlCambios', label: 'Control de cambios' },
];

/**
 * Valores que aplica cada nivel de compactación. Se copian a la plantilla al
 * elegir el nivel; después cada control puede ajustarse a mano.
 */
export const DENSITY_PRESETS: Record<
  TemplateDensity,
  {
    espaciado: Omit<BlogTemplateSpacing, 'anchoContenido'>;
    margenTitulos: [number, number];
    tabla: TemplateDensity;
  }
> = {
  compacta: {
    espaciado: {
      interlineado: 1.45,
      espacioParrafo: 0.5,
      espacioBloques: 0.6,
      espacioListas: 0.1,
      sangriaListas: 1.2,
    },
    margenTitulos: [1, 0.35],
    tabla: 'compacta',
  },
  normal: {
    espaciado: {
      interlineado: 1.7,
      espacioParrafo: 1,
      espacioBloques: 1,
      espacioListas: 0.25,
      sangriaListas: 1.5,
    },
    margenTitulos: [1.6, 0.55],
    tabla: 'normal',
  },
  amplia: {
    espaciado: {
      interlineado: 1.95,
      espacioParrafo: 1.5,
      espacioBloques: 1.6,
      espacioListas: 0.5,
      sangriaListas: 1.8,
    },
    margenTitulos: [2.2, 0.8],
    tabla: 'amplia',
  },
};

const TABLE_CELL_PADDING: Record<TemplateDensity, string> = {
  compacta: '0.3rem 0.5rem',
  normal: '0.55rem 0.75rem',
  amplia: '0.85rem 1.1rem',
};

export function createDefaultBlogTemplate(): CreateBlogTemplateRequest {
  return {
    nombre: 'Plantilla sin nombre',
    mostrarIndice: true,
    tocPosition: 'lateral',
    fuentes: {
      titulo: FONT_FAMILY_OPTIONS[0].value,
      subtitulo: FONT_FAMILY_OPTIONS[0].value,
      contenido: FONT_FAMILY_OPTIONS[1].value,
    },
    paragraphFontSize: 1,
    headings: { h1: 2.25, h2: 1.875, h3: 1.5, h4: 1.25, h5: 1.125, h6: 1 },
    coloresClaro: {
      texto: '#1b1b1f',
      enlaces: '#4f46e5',
      acento: '#4f46e5',
      primario: '#4f46e5',
      tablaEncabezadoFondo: '#eef0f6',
      tablaEncabezadoTexto: '#1b1b1f',
      tablaBorde: '#d5d7de',
      tablaFilaAlterna: '#f6f7fb',
      citaFondo: '#f4f4f8',
    },
    coloresOscuro: {
      texto: '#e4e2e6',
      enlaces: '#b4c5ff',
      acento: '#b4c5ff',
      primario: '#b4c5ff',
      tablaEncabezadoFondo: '#2a2b33',
      tablaEncabezadoTexto: '#ffffff',
      tablaBorde: '#44464f',
      tablaFilaAlterna: '#23242b',
      citaFondo: '#24252c',
    },
    coloresEncabezadosClaro: { h1: '#1b1b1f', h2: '#1b1b1f', h3: '#1b1b1f', h4: '#1b1b1f', h5: '#1b1b1f', h6: '#1b1b1f' },
    coloresEncabezadosOscuro: { h1: '#ffffff', h2: '#ffffff', h3: '#ffffff', h4: '#ffffff', h5: '#ffffff', h6: '#ffffff' },
    espaciado: { ...DENSITY_PRESETS.normal.espaciado, anchoContenido: 48 },
    encabezado: { ...DEFAULT_HEADER_VISIBILITY },
    headerStyle: 'tarjeta',
    estadoStyle: 'tarjeta',
    densidad: 'normal',
    tabla: {
      estilo: 'cuadricula',
      densidad: 'normal',
      tamanoFuente: 0.95,
      grosorBorde: 1,
      radioBorde: 0,
      anchoCompleto: true,
      resaltarFila: true,
      encabezadoNegrita: true,
      encabezadoTransformacion: 'ninguna',
      encabezadoAlineacion: 'izquierda',
    },
    estiloTitulos: {
      pesoFuente: 700,
      alturaLinea: 1.25,
      espaciadoLetras: 0,
      transformacion: 'ninguna',
      margenSuperior: DENSITY_PRESETS.normal.margenTitulos[0],
      margenInferior: DENSITY_PRESETS.normal.margenTitulos[1],
      decoracion: 'ninguna',
      numeracion: false,
      niveles: completeHeadingLevels({ pesoFuente: 700, transformacion: 'ninguna', decoracion: 'ninguna' }),
    },
    citas: { estilo: 'barra', cursiva: false },
    alineacionContenido: 'izquierda',
    pdfViewer: { ...DEFAULT_PDF_VIEWER },
  };
}

/** Aplica un nivel de compactación sobre una configuración existente. */
export function applyDensity<T extends BlogTemplateValues>(values: T, density: TemplateDensity): T {
  const preset = DENSITY_PRESETS[density];
  return {
    ...values,
    densidad: density,
    espaciado: { ...values.espaciado, ...preset.espaciado },
    tabla: { ...values.tabla, densidad: preset.tabla },
    estiloTitulos: {
      ...values.estiloTitulos,
      margenSuperior: preset.margenTitulos[0],
      margenInferior: preset.margenTitulos[1],
    },
  };
}

/**
 * Completa con valores por omisión los campos que no traen las plantillas
 * guardadas antes de agregar tablas, títulos, compactación y citas.
 */
export function normalizeBlogTemplate<T extends Partial<CreateBlogTemplateRequest>>(
  raw: T,
): T & CreateBlogTemplateRequest {
  const d = createDefaultBlogTemplate();
  return {
    ...d,
    ...raw,
    fuentes: { ...d.fuentes, ...raw.fuentes },
    headings: { ...d.headings, ...raw.headings },
    coloresClaro: { ...d.coloresClaro, ...raw.coloresClaro },
    coloresOscuro: { ...d.coloresOscuro, ...raw.coloresOscuro },
    coloresEncabezadosClaro: { ...d.coloresEncabezadosClaro, ...raw.coloresEncabezadosClaro },
    coloresEncabezadosOscuro: { ...d.coloresEncabezadosOscuro, ...raw.coloresEncabezadosOscuro },
    espaciado: { ...d.espaciado, ...raw.espaciado },
    encabezado: { ...d.encabezado, ...raw.encabezado },
    densidad: raw.densidad ?? d.densidad,
    tabla: { ...d.tabla, ...raw.tabla },
    estiloTitulos: normalizeHeadingStyle(d.estiloTitulos, raw.estiloTitulos),
    citas: { ...d.citas, ...raw.citas },
    alineacionContenido: raw.alineacionContenido ?? d.alineacionContenido,
    pdfViewer: { ...d.pdfViewer, ...raw.pdfViewer },
  };
}

function normalizeHeadingStyle(
  defaults: BlogTemplateHeadingStyle,
  raw: Partial<BlogTemplateHeadingStyle> | undefined,
): BlogTemplateHeadingStyle {
  const general = { ...defaults, ...raw };
  // Sin niveles guardados, cada nivel sale de los valores generales de *esta* plantilla.
  return { ...general, niveles: completeHeadingLevels(general, raw?.niveles) };
}

const ALIGN_CSS: Record<TextAlign, string> = { izquierda: 'left', centro: 'center', derecha: 'right' };
const CONTENT_ALIGN_CSS: Record<ContentAlign, string> = { ...ALIGN_CSS, justificado: 'justify' };
const CONTENT_ALIGN_FLEX: Record<ContentAlign, string> = {
  izquierda: 'flex-start',
  centro: 'center',
  derecha: 'flex-end',
  justificado: 'flex-start',
};
const TRANSFORM_CSS: Record<TextTransform, string> = {
  ninguna: 'none',
  mayusculas: 'uppercase',
  capitalizar: 'capitalize',
};

function tableStyleVars(tabla: BlogTemplateTable, colores: BlogTemplateColors): Record<string, string> {
  const border = `${tabla.grosorBorde}px`;
  // Qué bordes lleva cada estilo: [contorno, verticales, horizontales].
  const borders: Record<TableStyle, [string, string, string]> = {
    cuadricula: [border, border, border],
    rayada: [border, '0px', '0px'],
    horizontal: ['0px', '0px', border],
    minima: ['0px', '0px', '0px'],
    tarjeta: [border, '0px', border],
  };
  const [outer, vertical, horizontal] = borders[tabla.estilo];
  return {
    '--blog-template-table-display': tabla.anchoCompleto ? 'table' : 'block',
    '--blog-template-table-width': tabla.anchoCompleto ? '100%' : 'fit-content',
    '--blog-template-table-font-size': `${tabla.tamanoFuente}rem`,
    '--blog-template-table-cell-padding': TABLE_CELL_PADDING[tabla.densidad],
    '--blog-template-table-border-color': colores.tablaBorde,
    '--blog-template-table-outer-border': outer,
    '--blog-template-table-vertical-border': vertical,
    '--blog-template-table-horizontal-border': horizontal,
    '--blog-template-table-header-border': tabla.estilo === 'minima' ? `${Math.max(tabla.grosorBorde, 2)}px` : horizontal,
    '--blog-template-table-radius': tabla.estilo === 'tarjeta' ? `${Math.max(tabla.radioBorde, 0.5)}rem` : `${tabla.radioBorde}rem`,
    '--blog-template-table-header-bg': tabla.estilo === 'minima' ? 'transparent' : colores.tablaEncabezadoFondo,
    '--blog-template-table-header-color': colores.tablaEncabezadoTexto,
    '--blog-template-table-header-weight': tabla.encabezadoNegrita ? '700' : '500',
    '--blog-template-table-header-transform': TRANSFORM_CSS[tabla.encabezadoTransformacion],
    '--blog-template-table-header-align': ALIGN_CSS[tabla.encabezadoAlineacion],
    '--blog-template-table-stripe': tabla.estilo === 'rayada' ? colores.tablaFilaAlterna : 'transparent',
    '--blog-template-table-hover': tabla.resaltarFila ? colores.tablaFilaAlterna : 'transparent',
  };
}

function headingStyleVars(titulos: BlogTemplateHeadingStyle, colores: BlogTemplateColors): Record<string, string> {
  const accent = colores.acento;
  const decoration: Record<HeadingDecoration, [string, string, string, string]> = {
    // [borde inferior, borde lateral, relleno, fondo]
    ninguna: ['none', 'none', '0', 'transparent'],
    subrayado: [`2px solid ${accent}`, 'none', '0 0 0.25em', 'transparent'],
    barra: ['none', `0.3em solid ${accent}`, '0 0 0 0.5em', 'transparent'],
    fondo: ['none', 'none', '0.25em 0.5em', `color-mix(in srgb, ${accent} 14%, transparent)`],
  };
  const [borderBottom, borderLeft, padding, background] = decoration[titulos.decoracion];
  const levelVars: Record<string, string> = {};
  const niveles = titulos.niveles ?? completeHeadingLevels(titulos);
  for (const level of Object.keys(niveles) as HeadingLevel[]) {
    const style = niveles[level];
    const [lBottom, lLeft, lPadding, lBackground] = decoration[style.decoracion];
    const prefix = `--blog-template-${level}`;
    levelVars[`${prefix}-weight`] = `${style.pesoFuente}`;
    levelVars[`${prefix}-transform`] = TRANSFORM_CSS[style.transformacion];
    levelVars[`${prefix}-style`] = style.cursiva ? 'italic' : 'normal';
    levelVars[`${prefix}-border-bottom`] = lBottom;
    levelVars[`${prefix}-border-left`] = lLeft;
    levelVars[`${prefix}-padding`] = lPadding;
    levelVars[`${prefix}-background`] = lBackground;
    // "Como el contenido" no define variable: el título hereda la alineación general.
    if (style.alineacion !== 'heredar') levelVars[`${prefix}-align`] = ALIGN_CSS[style.alineacion];
  }
  return {
    ...levelVars,
    '--blog-template-heading-weight': `${titulos.pesoFuente}`,
    '--blog-template-heading-line-height': `${titulos.alturaLinea}`,
    '--blog-template-heading-letter-spacing': `${titulos.espaciadoLetras}em`,
    '--blog-template-heading-transform': TRANSFORM_CSS[titulos.transformacion],
    '--blog-template-heading-margin-top': `${titulos.margenSuperior}em`,
    '--blog-template-heading-margin-bottom': `${titulos.margenInferior}em`,
    '--blog-template-heading-border-bottom': borderBottom,
    '--blog-template-heading-border-left': borderLeft,
    '--blog-template-heading-padding': padding,
    '--blog-template-heading-background': background,
    '--blog-template-h2-number': titulos.numeracion ? 'counter(blog-h2) ". "' : 'none',
    '--blog-template-h3-number': titulos.numeracion ? 'counter(blog-h2) "." counter(blog-h3) " "' : 'none',
  };
}

function quoteStyleVars(citas: BlogTemplateQuote, colores: BlogTemplateColors): Record<string, string> {
  const styles: Record<QuoteStyle, [string, string, string, string, string]> = {
    // [borde lateral, fondo, radio, relleno, tamaño de fuente]
    barra: [`0.25rem solid ${colores.acento}`, colores.citaFondo, '0', '0.2rem 1rem', '1em'],
    tarjeta: [`0.25rem solid ${colores.acento}`, colores.citaFondo, '0.75rem', '0.75rem 1.25rem', '1em'],
    minima: [`1px solid ${colores.tablaBorde}`, 'transparent', '0', '0 1rem', '1em'],
    destacada: ['none', 'transparent', '0', '0.5rem 1.5rem', '1.2em'],
  };
  const [border, background, radius, padding, fontSize] = styles[citas.estilo];
  return {
    '--blog-template-quote-border': border,
    '--blog-template-quote-bg': background,
    '--blog-template-quote-radius': radius,
    '--blog-template-quote-padding': padding,
    '--blog-template-quote-font-size': fontSize,
    '--blog-template-quote-font-style': citas.cursiva || citas.estilo === 'destacada' ? 'italic' : 'normal',
    '--blog-template-quote-color': citas.estilo === 'destacada' ? colores.acento : colores.texto,
  };
}

export function blogTemplateStyleVars(template: BlogTemplateValues, mode: TemplateColorMode): Record<string, string> {
  const t = normalizeBlogTemplate(template);
  const colores = mode === 'oscuro' ? t.coloresOscuro : t.coloresClaro;
  const coloresEncabezados = mode === 'oscuro' ? t.coloresEncabezadosOscuro : t.coloresEncabezadosClaro;
  return {
    '--blog-template-font-titulo': t.fuentes.titulo,
    '--blog-template-font-subtitulo': t.fuentes.subtitulo,
    '--blog-template-font-contenido': t.fuentes.contenido,
    '--blog-template-paragraph-size': `${t.paragraphFontSize}rem`,
    '--blog-template-h1-size': `${t.headings.h1}rem`,
    '--blog-template-h2-size': `${t.headings.h2}rem`,
    '--blog-template-h3-size': `${t.headings.h3}rem`,
    '--blog-template-h4-size': `${t.headings.h4}rem`,
    '--blog-template-h5-size': `${t.headings.h5}rem`,
    '--blog-template-h6-size': `${t.headings.h6}rem`,
    '--blog-template-h1-color': coloresEncabezados.h1,
    '--blog-template-h2-color': coloresEncabezados.h2,
    '--blog-template-h3-color': coloresEncabezados.h3,
    '--blog-template-h4-color': coloresEncabezados.h4,
    '--blog-template-h5-color': coloresEncabezados.h5,
    '--blog-template-h6-color': coloresEncabezados.h6,
    '--blog-template-text-color': colores.texto,
    '--blog-template-link-color': colores.enlaces,
    '--blog-template-accent-color': colores.acento,
    '--blog-template-primary-color': colores.primario,
    '--blog-template-line-height': `${t.espaciado.interlineado}`,
    '--blog-template-paragraph-spacing': `${t.espaciado.espacioParrafo}em`,
    '--blog-template-content-width': `${t.espaciado.anchoContenido}rem`,
    '--blog-template-block-spacing': `${t.espaciado.espacioBloques}em`,
    '--blog-template-list-item-spacing': `${t.espaciado.espacioListas}em`,
    '--blog-template-list-indent': `${t.espaciado.sangriaListas}em`,
    '--blog-template-text-align': CONTENT_ALIGN_CSS[t.alineacionContenido],
    // Equivalente para filas flex (insignias, metadatos): justificado se comporta como izquierda.
    '--blog-template-flex-align': CONTENT_ALIGN_FLEX[t.alineacionContenido],
    // Al justificar se activa la separación silábica para evitar huecos grandes entre palabras.
    '--blog-template-hyphens': t.alineacionContenido === 'justificado' ? 'auto' : 'manual',
    ...tableStyleVars(t.tabla, colores),
    ...headingStyleVars(t.estiloTitulos, colores),
    ...quoteStyleVars(t.citas, colores),
  };
}
