import {
  applyDensity,
  BlogTemplateColors,
  BlogTemplateValues,
  createDefaultBlogTemplate,
  FONT_FAMILY_OPTIONS,
  normalizeBlogTemplate,
} from './blog-template.models';

export interface BlogTemplatePreset {
  id: string;
  nombre: string;
  descripcion: string;
  /** Colores para la miniatura del selector: [fondo, texto, acento]. */
  muestra: [string, string, string];
  valores: BlogTemplateValues;
}

const [BRAND, ROBOTO, SERIF, SYSTEM, MONO, HUMANIST, FRIENDLY, ELEGANT, EDITORIAL_SERIF, MONO_ALT, CORPORATE] =
  FONT_FAMILY_OPTIONS.map((font) => font.value);

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? Partial<T[K]> : T[K] };

/** Parte de la plantilla por omisión y sobrescribe solo lo indicado. */
function build(overrides: DeepPartial<BlogTemplateValues>): BlogTemplateValues {
  const { nombre: _nombre, ...values } = normalizeBlogTemplate({
    ...createDefaultBlogTemplate(),
    ...overrides,
  } as Parameters<typeof normalizeBlogTemplate>[0]);
  return values;
}

function palette(
  base: Partial<BlogTemplateColors> & Pick<BlogTemplateColors, 'texto' | 'acento'>,
  mode: 'claro' | 'oscuro',
): BlogTemplateColors {
  const defaults = createDefaultBlogTemplate();
  const fallback = mode === 'oscuro' ? defaults.coloresOscuro : defaults.coloresClaro;
  return {
    ...fallback,
    enlaces: base.acento,
    primario: base.acento,
    ...base,
  };
}

function headingColors(color: string) {
  return { h1: color, h2: color, h3: color, h4: color, h5: color, h6: color };
}

export const BLOG_TEMPLATE_PRESETS: BlogTemplatePreset[] = [
  {
    id: 'institucional',
    nombre: 'Institucional',
    descripcion: 'Equilibrado y sobrio. Tablas en cuadrícula y encabezado tipo tarjeta.',
    muestra: ['#ffffff', '#1b1b1f', '#4f46e5'],
    valores: build({}),
  },
  {
    id: 'compacto',
    nombre: 'Compacto',
    descripcion: 'Máxima información por pantalla: poco espacio, tablas densas y texto pequeño.',
    muestra: ['#ffffff', '#202124', '#0b57d0'],
    valores: applyDensity(
      build({
        tocPosition: 'superior',
        fuentes: { titulo: SYSTEM, subtitulo: SYSTEM, contenido: SYSTEM },
        paragraphFontSize: 0.9,
        headings: { h1: 1.75, h2: 1.4, h3: 1.2, h4: 1.05, h5: 1, h6: 0.95 },
        coloresClaro: palette({ texto: '#202124', acento: '#0b57d0' }, 'claro'),
        coloresOscuro: palette({ texto: '#e3e3e3', acento: '#a8c7fa' }, 'oscuro'),
        espaciado: { anchoContenido: 64 },
        headerStyle: 'minimo',
        estadoStyle: 'compacta',
        tabla: { estilo: 'rayada', tamanoFuente: 0.85 },
        estiloTitulos: { pesoFuente: 600 },
        citas: { estilo: 'minima' },
      }),
      'compacta',
    ),
  },
  {
    id: 'editorial',
    nombre: 'Editorial',
    descripcion: 'Lectura cómoda tipo revista: serif, interlineado amplio y citas destacadas.',
    muestra: ['#fffdf8', '#2b2620', '#9a3412'],
    valores: applyDensity(
      build({
        tocPosition: 'lateral',
        fuentes: { titulo: SERIF, subtitulo: SERIF, contenido: SERIF },
        paragraphFontSize: 1.1,
        headings: { h1: 2.75, h2: 2, h3: 1.55, h4: 1.3, h5: 1.15, h6: 1 },
        coloresClaro: palette(
          {
            texto: '#2b2620',
            acento: '#9a3412',
            tablaEncabezadoFondo: '#f5ede4',
            tablaEncabezadoTexto: '#2b2620',
            tablaBorde: '#e2d6c8',
            tablaFilaAlterna: '#faf5ef',
            citaFondo: '#faf5ef',
          },
          'claro',
        ),
        coloresOscuro: palette({ texto: '#ece4da', acento: '#fdba74' }, 'oscuro'),
        coloresEncabezadosClaro: headingColors('#2b2620'),
        headerStyle: 'centrado',
        estadoStyle: 'minimo',
        tabla: { estilo: 'horizontal', encabezadoTransformacion: 'mayusculas', tamanoFuente: 0.9 },
        estiloTitulos: { pesoFuente: 600, alturaLinea: 1.15 },
        citas: { estilo: 'destacada', cursiva: true },
        alineacionContenido: 'justificado',
      }),
      'amplia',
    ),
  },
  {
    id: 'moderno',
    nombre: 'Moderno',
    descripcion: 'Títulos en negrita con barra de acento, banner y tablas tipo tarjeta.',
    muestra: ['#ffffff', '#111827', '#0d9488'],
    valores: build({
      fuentes: { titulo: BRAND, subtitulo: BRAND, contenido: ROBOTO },
      coloresClaro: palette(
        {
          texto: '#111827',
          acento: '#0d9488',
          tablaEncabezadoFondo: '#0d9488',
          tablaEncabezadoTexto: '#ffffff',
          tablaBorde: '#d1d5db',
          tablaFilaAlterna: '#f0fdfa',
          citaFondo: '#f0fdfa',
        },
        'claro',
      ),
      coloresOscuro: palette(
        {
          texto: '#e5e7eb',
          acento: '#2dd4bf',
          tablaEncabezadoFondo: '#115e59',
          tablaEncabezadoTexto: '#ffffff',
          tablaFilaAlterna: '#132a28',
        },
        'oscuro',
      ),
      coloresEncabezadosClaro: { ...headingColors('#111827'), h2: '#0f766e' },
      coloresEncabezadosOscuro: { ...headingColors('#ffffff'), h2: '#5eead4' },
      headerStyle: 'banner',
      estadoStyle: 'banner',
      tabla: { estilo: 'tarjeta', radioBorde: 0.75, encabezadoAlineacion: 'centro' },
      estiloTitulos: { pesoFuente: 800, decoracion: 'barra', espaciadoLetras: -0.01 },
      citas: { estilo: 'tarjeta' },
    }),
  },
  {
    id: 'minimalista',
    nombre: 'Minimalista',
    descripcion: 'Sin adornos: escala de grises, tablas mínimas y encabezado de una línea.',
    muestra: ['#ffffff', '#262626', '#525252'],
    valores: build({
      mostrarIndice: false,
      fuentes: { titulo: SYSTEM, subtitulo: SYSTEM, contenido: SYSTEM },
      coloresClaro: palette(
        {
          texto: '#262626',
          acento: '#525252',
          enlaces: '#171717',
          tablaEncabezadoFondo: '#ffffff',
          tablaEncabezadoTexto: '#171717',
          tablaBorde: '#d4d4d4',
          tablaFilaAlterna: '#fafafa',
          citaFondo: '#ffffff',
        },
        'claro',
      ),
      coloresOscuro: palette({ texto: '#e5e5e5', acento: '#a3a3a3', enlaces: '#ffffff' }, 'oscuro'),
      headerStyle: 'minimo',
      estadoStyle: 'minimo',
      tabla: { estilo: 'minima', encabezadoNegrita: false, resaltarFila: false },
      estiloTitulos: { pesoFuente: 600 },
      citas: { estilo: 'minima' },
    }),
  },
  {
    id: 'tecnico',
    nombre: 'Técnico / Normativo',
    descripcion: 'Para procedimientos: títulos numerados, subrayados y tablas en cuadrícula.',
    muestra: ['#ffffff', '#1e293b', '#1d4ed8'],
    valores: build({
      fuentes: { titulo: BRAND, subtitulo: ROBOTO, contenido: ROBOTO },
      coloresClaro: palette(
        {
          texto: '#1e293b',
          acento: '#1d4ed8',
          tablaEncabezadoFondo: '#1e3a8a',
          tablaEncabezadoTexto: '#ffffff',
          tablaBorde: '#cbd5e1',
          tablaFilaAlterna: '#f1f5f9',
          citaFondo: '#eff6ff',
        },
        'claro',
      ),
      coloresOscuro: palette(
        {
          texto: '#e2e8f0',
          acento: '#93c5fd',
          tablaEncabezadoFondo: '#1e3a8a',
          tablaEncabezadoTexto: '#ffffff',
        },
        'oscuro',
      ),
      coloresEncabezadosClaro: headingColors('#1e3a8a'),
      coloresEncabezadosOscuro: headingColors('#bfdbfe'),
      headerStyle: 'tarjeta',
      estadoStyle: 'apilada',
      tabla: {
        estilo: 'cuadricula',
        encabezadoTransformacion: 'mayusculas',
        tamanoFuente: 0.9,
        densidad: 'compacta',
      },
      estiloTitulos: { decoracion: 'subrayado', numeracion: true },
      citas: { estilo: 'tarjeta' },
      alineacionContenido: 'justificado',
    }),
  },
  {
    id: 'alto-contraste',
    nombre: 'Alto contraste',
    descripcion: 'Accesible: texto más grande, negro puro sobre blanco y bordes gruesos.',
    muestra: ['#ffffff', '#000000', '#b00020'],
    valores: build({
      paragraphFontSize: 1.15,
      headings: { h1: 2.5, h2: 2, h3: 1.65, h4: 1.4, h5: 1.25, h6: 1.15 },
      coloresClaro: palette(
        {
          texto: '#000000',
          acento: '#b00020',
          enlaces: '#0000ee',
          tablaEncabezadoFondo: '#000000',
          tablaEncabezadoTexto: '#ffffff',
          tablaBorde: '#000000',
          tablaFilaAlterna: '#ececec',
          citaFondo: '#f2f2f2',
        },
        'claro',
      ),
      coloresOscuro: palette(
        {
          texto: '#ffffff',
          acento: '#ffd600',
          enlaces: '#8ab4ff',
          tablaEncabezadoFondo: '#ffffff',
          tablaEncabezadoTexto: '#000000',
          tablaBorde: '#ffffff',
          tablaFilaAlterna: '#2a2a2a',
          citaFondo: '#1a1a1a',
        },
        'oscuro',
      ),
      coloresEncabezadosClaro: headingColors('#000000'),
      coloresEncabezadosOscuro: headingColors('#ffffff'),
      espaciado: { interlineado: 1.85 },
      headerStyle: 'insignias',
      tabla: { estilo: 'cuadricula', grosorBorde: 2, tamanoFuente: 1 },
      estiloTitulos: { pesoFuente: 800, decoracion: 'subrayado' },
      citas: { estilo: 'barra' },
    }),
  },
  {
    id: 'presentacion',
    nombre: 'Presentación',
    descripcion: 'Títulos grandes en mayúsculas con fondo de color, ideal para circulares.',
    muestra: ['#ffffff', '#1f1147', '#7c3aed'],
    valores: build({
      tocPosition: 'superior',
      fuentes: { titulo: BRAND, subtitulo: BRAND, contenido: ROBOTO },
      headings: { h1: 3, h2: 2.1, h3: 1.6, h4: 1.3, h5: 1.15, h6: 1 },
      coloresClaro: palette(
        {
          texto: '#1f1147',
          acento: '#7c3aed',
          tablaEncabezadoFondo: '#ede9fe',
          tablaEncabezadoTexto: '#4c1d95',
          tablaBorde: '#ddd6fe',
          tablaFilaAlterna: '#f5f3ff',
          citaFondo: '#f5f3ff',
        },
        'claro',
      ),
      coloresOscuro: palette({ texto: '#ede9fe', acento: '#c4b5fd', tablaFilaAlterna: '#241a3d' }, 'oscuro'),
      coloresEncabezadosClaro: headingColors('#4c1d95'),
      coloresEncabezadosOscuro: headingColors('#ddd6fe'),
      headerStyle: 'banner',
      estadoStyle: 'banner',
      tabla: { estilo: 'rayada', radioBorde: 0.5, encabezadoTransformacion: 'mayusculas' },
      estiloTitulos: {
        pesoFuente: 800,
        transformacion: 'mayusculas',
        espaciadoLetras: 0.04,
        decoracion: 'fondo',
      },
      citas: { estilo: 'destacada' },
    }),
  },
  {
    id: 'academico',
    nombre: 'Académico',
    descripcion: 'Para manuales extensos: serif numerada, interlineado amplio y citas en cursiva.',
    muestra: ['#fdfbf7', '#1c1917', '#7f1d1d'],
    valores: applyDensity(
      build({
        tocPosition: 'lateral',
        fuentes: { titulo: ELEGANT, subtitulo: ELEGANT, contenido: EDITORIAL_SERIF },
        paragraphFontSize: 1.05,
        headings: { h1: 2.25, h2: 1.75, h3: 1.4, h4: 1.2, h5: 1.1, h6: 1 },
        coloresClaro: palette(
          {
            texto: '#1c1917',
            acento: '#7f1d1d',
            tablaEncabezadoFondo: '#f5f0e8',
            tablaEncabezadoTexto: '#1c1917',
            tablaBorde: '#e7e0d3',
            tablaFilaAlterna: '#faf7f0',
            citaFondo: '#faf7f0',
          },
          'claro',
        ),
        coloresOscuro: palette({ texto: '#e7e0d3', acento: '#fca5a5' }, 'oscuro'),
        coloresEncabezadosClaro: headingColors('#1c1917'),
        headerStyle: 'centrado',
        estadoStyle: 'minimo',
        tabla: { estilo: 'horizontal', tamanoFuente: 0.95 },
        estiloTitulos: { pesoFuente: 500, numeracion: true },
        citas: { estilo: 'minima', cursiva: true },
        alineacionContenido: 'justificado',
      }),
      'amplia',
    ),
  },
  {
    id: 'nordico',
    nombre: 'Nórdico',
    descripcion: 'Tonos fríos y aire: bordes muy redondeados y tablas suaves.',
    muestra: ['#f0f9ff', '#334155', '#0ea5e9'],
    valores: applyDensity(
      build({
        fuentes: { titulo: FRIENDLY, subtitulo: FRIENDLY, contenido: HUMANIST },
        coloresClaro: palette(
          {
            texto: '#334155',
            acento: '#0ea5e9',
            tablaEncabezadoFondo: '#e0f2fe',
            tablaEncabezadoTexto: '#0c4a6e',
            tablaBorde: '#bae6fd',
            tablaFilaAlterna: '#f0f9ff',
            citaFondo: '#f0f9ff',
          },
          'claro',
        ),
        coloresOscuro: palette({ texto: '#e2e8f0', acento: '#38bdf8' }, 'oscuro'),
        headerStyle: 'minimo',
        estadoStyle: 'apilada',
        tabla: { estilo: 'tarjeta', radioBorde: 1, encabezadoAlineacion: 'centro' },
        estiloTitulos: { pesoFuente: 500 },
        citas: { estilo: 'tarjeta' },
      }),
      'amplia',
    ),
  },
  {
    id: 'manual-tecnico',
    nombre: 'Manual técnico',
    descripcion: 'Cuerpo monoespaciado para specs y procedimientos con comandos o código.',
    muestra: ['#0f172a', '#4ade80', '#16a34a'],
    valores: applyDensity(
      build({
        tocPosition: 'superior',
        fuentes: { titulo: BRAND, subtitulo: CORPORATE, contenido: MONO_ALT },
        paragraphFontSize: 0.95,
        coloresClaro: palette(
          {
            texto: '#0f172a',
            acento: '#16a34a',
            tablaEncabezadoFondo: '#0f172a',
            tablaEncabezadoTexto: '#ffffff',
            tablaBorde: '#334155',
            tablaFilaAlterna: '#f1f5f9',
            citaFondo: '#ecfdf5',
          },
          'claro',
        ),
        coloresOscuro: palette(
          { texto: '#e2e8f0', acento: '#4ade80', tablaEncabezadoFondo: '#064e3b' },
          'oscuro',
        ),
        headerStyle: 'tarjeta',
        estadoStyle: 'apilada',
        tabla: { estilo: 'cuadricula', tamanoFuente: 0.85, densidad: 'compacta' },
        estiloTitulos: { pesoFuente: 700, decoracion: 'barra' },
        citas: { estilo: 'barra' },
      }),
      'compacta',
    ),
  },
  {
    id: 'calido',
    nombre: 'Cálido',
    descripcion: 'Paleta cercana en tonos tierra: ideal para comunicados y bienvenida.',
    muestra: ['#fff7ed', '#451a03', '#ea580c'],
    valores: build({
      fuentes: { titulo: FRIENDLY, subtitulo: FRIENDLY, contenido: HUMANIST },
      coloresClaro: palette(
        {
          texto: '#451a03',
          acento: '#ea580c',
          tablaEncabezadoFondo: '#ffedd5',
          tablaEncabezadoTexto: '#7c2d12',
          tablaBorde: '#fed7aa',
          tablaFilaAlterna: '#fff7ed',
          citaFondo: '#fff7ed',
        },
        'claro',
      ),
      coloresOscuro: palette({ texto: '#fed7aa', acento: '#fb923c' }, 'oscuro'),
      coloresEncabezadosClaro: headingColors('#7c2d12'),
      headerStyle: 'insignias',
      estadoStyle: 'banner',
      tabla: { estilo: 'rayada', radioBorde: 0.5 },
      estiloTitulos: { pesoFuente: 700 },
      citas: { estilo: 'tarjeta' },
    }),
  },
];
