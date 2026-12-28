import { BlogTemplateValues, HEADING_LEVELS, normalizeBlogTemplate } from './blog-template.models';

/**
 * Preferencias de lectura de cada lector. Se aplican encima de la plantilla
 * del documento y solo afectan a quien lee (se guardan en su navegador).
 */
export type ReadingTheme = 'plantilla' | 'claro' | 'sepia' | 'oscuro' | 'contraste';
export type ReadingFont = 'plantilla' | 'sans' | 'serif' | 'legible' | 'mono';
export type ReadingLineHeight = 'plantilla' | 'compacto' | 'normal' | 'amplio';
export type ReadingWidth = 'plantilla' | 'estrecho' | 'medio' | 'ancho';
export type ReadingAlign = 'plantilla' | 'izquierda' | 'justificado';
export type ReadingSpacing = 'normal' | 'amplio';

export interface ReadingPreferences {
  /** Multiplicador del tamaño de texto (1 = el de la plantilla). */
  escalaTexto: number;
  tema: ReadingTheme;
  fuente: ReadingFont;
  interlineado: ReadingLineHeight;
  ancho: ReadingWidth;
  alineacion: ReadingAlign;
  espaciado: ReadingSpacing;
  /** Oculta índice, portada, etiquetas y metadatos para leer sin distracciones. */
  modoEnfoque: boolean;
  /** Barra superior con el avance de lectura. */
  mostrarProgreso: boolean;
}

export const DEFAULT_READING_PREFERENCES: ReadingPreferences = {
  escalaTexto: 1,
  tema: 'plantilla',
  fuente: 'plantilla',
  interlineado: 'plantilla',
  ancho: 'plantilla',
  alineacion: 'plantilla',
  espaciado: 'normal',
  modoEnfoque: false,
  mostrarProgreso: true,
};

export const READING_SCALE = { min: 0.85, max: 1.6, step: 0.05 } as const;

export const READING_THEME_OPTIONS: { value: ReadingTheme; label: string }[] = [
  { value: 'plantilla', label: 'Original' },
  { value: 'claro', label: 'Claro' },
  { value: 'sepia', label: 'Sepia' },
  { value: 'oscuro', label: 'Oscuro' },
  { value: 'contraste', label: 'Alto contraste' },
];

export const READING_FONT_OPTIONS: { value: ReadingFont; label: string }[] = [
  { value: 'plantilla', label: 'Original' },
  { value: 'sans', label: 'Sans' },
  { value: 'serif', label: 'Serif' },
  { value: 'legible', label: 'Muy legible' },
  { value: 'mono', label: 'Mono' },
];

export const READING_LINE_HEIGHT_OPTIONS: { value: ReadingLineHeight; label: string }[] = [
  { value: 'plantilla', label: 'Original' },
  { value: 'compacto', label: 'Compacto' },
  { value: 'normal', label: 'Normal' },
  { value: 'amplio', label: 'Amplio' },
];

export const READING_WIDTH_OPTIONS: { value: ReadingWidth; label: string }[] = [
  { value: 'plantilla', label: 'Original' },
  { value: 'estrecho', label: 'Estrecho' },
  { value: 'medio', label: 'Medio' },
  { value: 'ancho', label: 'Ancho' },
];

export const READING_ALIGN_OPTIONS: { value: ReadingAlign; label: string }[] = [
  { value: 'plantilla', label: 'Original' },
  { value: 'izquierda', label: 'Izquierda' },
  { value: 'justificado', label: 'Justificado' },
];

export const READING_SPACING_OPTIONS: { value: ReadingSpacing; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'amplio', label: 'Amplio' },
];

const FONT_STACKS: Record<Exclude<ReadingFont, 'plantilla'>, string> = {
  sans: 'Roboto, system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  // Formas abiertas y letras bien diferenciadas; disponibles en casi todos los sistemas.
  legible: 'Verdana, Tahoma, "Segoe UI", sans-serif',
  mono: '"Courier New", Consolas, monospace',
};

const LINE_HEIGHTS: Record<Exclude<ReadingLineHeight, 'plantilla'>, number> = {
  compacto: 1.45,
  normal: 1.7,
  amplio: 2.05,
};

const WIDTHS: Record<Exclude<ReadingWidth, 'plantilla'>, string> = {
  estrecho: '38rem',
  medio: '48rem',
  ancho: '66rem',
};

interface ReadingPalette {
  fondo: string;
  superficie: string;
  superficieAlta: string;
  texto: string;
  textoSecundario: string;
  enlace: string;
  acento: string;
  borde: string;
  scheme: 'light' | 'dark';
}

const PALETTES: Record<Exclude<ReadingTheme, 'plantilla'>, ReadingPalette> = {
  claro: {
    fondo: '#ffffff',
    superficie: '#f5f5f7',
    superficieAlta: '#ebebef',
    texto: '#1b1b1f',
    textoSecundario: '#55565e',
    enlace: '#3f51b5',
    acento: '#3f51b5',
    borde: '#d9d9e0',
    scheme: 'light',
  },
  sepia: {
    fondo: '#f6efdf',
    superficie: '#efe5cf',
    superficieAlta: '#e7dbc0',
    texto: '#433422',
    textoSecundario: '#6e5b43',
    enlace: '#8a4b14',
    acento: '#a0612a',
    borde: '#d9c9a8',
    scheme: 'light',
  },
  oscuro: {
    fondo: '#18181c',
    superficie: '#222228',
    superficieAlta: '#2c2c33',
    texto: '#e6e3dc',
    textoSecundario: '#b3b0a9',
    enlace: '#a8c0ff',
    acento: '#a8c0ff',
    borde: '#3b3b44',
    scheme: 'dark',
  },
  contraste: {
    fondo: '#000000',
    superficie: '#111111',
    superficieAlta: '#1e1e1e',
    texto: '#ffffff',
    textoSecundario: '#f0f0f0',
    enlace: '#ffe14d',
    acento: '#ffe14d',
    borde: '#ffffff',
    scheme: 'dark',
  },
};

export function isReadingThemeActive(prefs: ReadingPreferences): boolean {
  return prefs.tema !== 'plantilla';
}

/** Completa una preferencia guardada (posiblemente incompleta o de una versión anterior). */
export function normalizeReadingPreferences(raw: unknown): ReadingPreferences {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<ReadingPreferences>;
  const merged = { ...DEFAULT_READING_PREFERENCES, ...value };
  const escala = Number(merged.escalaTexto);
  merged.escalaTexto = Number.isFinite(escala)
    ? Math.min(READING_SCALE.max, Math.max(READING_SCALE.min, escala))
    : 1;
  return merged;
}

/**
 * Variables CSS que sobrescriben las de la plantilla. Se aplican sobre el
 * mismo `<article>` después de `blogTemplateStyleVars`, por eso ganan.
 */
export function readingStyleVars(
  prefs: ReadingPreferences,
  template: BlogTemplateValues | null,
): Record<string, string> {
  const vars: Record<string, string> = {};
  const base = normalizeBlogTemplate(template ?? {});

  if (prefs.escalaTexto !== 1) {
    const scale = prefs.escalaTexto;
    vars['--blog-template-paragraph-size'] = `${round(base.paragraphFontSize * scale)}rem`;
    vars['--blog-template-table-font-size'] = `${round(base.tabla.tamanoFuente * scale)}rem`;
    for (const { key } of HEADING_LEVELS) {
      vars[`--blog-template-${key}-size`] = `${round(base.headings[key] * scale)}rem`;
    }
    vars['--blog-reading-scale'] = `${scale}`;
  }

  if (prefs.fuente !== 'plantilla') {
    const font = FONT_STACKS[prefs.fuente];
    vars['--blog-template-font-contenido'] = font;
    vars['--blog-template-font-subtitulo'] = font;
    vars['--blog-template-font-titulo'] = font;
  }

  if (prefs.interlineado !== 'plantilla') {
    vars['--blog-template-line-height'] = `${LINE_HEIGHTS[prefs.interlineado]}`;
  }

  if (prefs.ancho !== 'plantilla') {
    vars['--blog-template-content-width'] = WIDTHS[prefs.ancho];
  }

  if (prefs.alineacion !== 'plantilla') {
    vars['--blog-reading-text-align'] = prefs.alineacion === 'justificado' ? 'justify' : 'start';
    vars['--blog-reading-hyphens'] = prefs.alineacion === 'justificado' ? 'auto' : 'manual';
  }

  if (prefs.espaciado === 'amplio') {
    vars['--blog-reading-letter-spacing'] = '0.035em';
    vars['--blog-reading-word-spacing'] = '0.12em';
  }

  if (prefs.tema !== 'plantilla') {
    const p = PALETTES[prefs.tema];
    Object.assign(vars, {
      'color-scheme': p.scheme,
      '--blog-reading-background': p.fondo,
      // Colores de la plantilla.
      '--blog-template-text-color': p.texto,
      '--blog-template-link-color': p.enlace,
      '--blog-template-accent-color': p.acento,
      '--blog-template-primary-color': p.acento,
      '--blog-template-quote-color': p.texto,
      '--blog-template-quote-bg': p.superficie,
      '--blog-template-table-border-color': p.borde,
      '--blog-template-table-header-bg': p.superficieAlta,
      '--blog-template-table-header-color': p.texto,
      '--blog-template-table-hover': p.superficie,
      '--blog-template-table-stripe': 'transparent',
      '--blog-template-heading-background': 'transparent',
      // Tokens del tema de la app usados por índice, código, insignias, etc.
      '--mat-sys-surface': p.fondo,
      '--mat-sys-surface-container-low': p.superficie,
      '--mat-sys-surface-container': p.superficie,
      '--mat-sys-surface-container-high': p.superficieAlta,
      '--mat-sys-on-surface': p.texto,
      '--mat-sys-on-surface-variant': p.textoSecundario,
      '--mat-sys-outline-variant': p.borde,
      '--mat-sys-primary': p.acento,
    });
    for (const { key } of HEADING_LEVELS) {
      vars[`--blog-template-${key}-color`] = p.texto;
    }
  }

  return vars;
}

/** Minutos estimados de lectura (≈200 palabras por minuto, mínimo 1). */
export function estimateReadingMinutes(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/[#>*_`|[\]()-]/g, ' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
