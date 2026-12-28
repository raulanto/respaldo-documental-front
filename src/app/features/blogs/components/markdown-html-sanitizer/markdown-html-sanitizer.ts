import { SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { getAllowedBlogVideoEmbed } from '../video-markdown.extension/video-markdown.extension';

/**
 * Sanitización del HTML generado a partir del Markdown de los blogs.
 *
 * El Markdown puede incluir HTML escrito a mano (`<br>`, `<u>`, tablas,
 * `<details>`, `<div align="center">`, estilos en línea…). Todo pasa por el
 * sanitizador de Angular, con tres excepciones controladas por allow-list:
 *
 * 1. Iframes de video de proveedores permitidos: se reemplazan por un iframe
 *    generado aquí (nunca se reutiliza el del autor).
 * 2. Fórmulas KaTeX: solo si todo el árbol usa etiquetas/atributos/estilos que
 *    KaTeX genera. HTML que imite `.katex` con otra cosa adentro se sanitiza
 *    como cualquier otro.
 * 3. Atributo `style`: Angular lo elimina; aquí se conservan solo propiedades
 *    CSS de presentación con valores sin `url()`, `expression`, etc.
 *
 * Todo el análisis se hace en un documento inerte para que el HTML del autor
 * no cargue imágenes ni ejecute manejadores (`onerror`) mientras se revisa.
 */

const IFRAME_PATTERN = /<iframe\b([^>]*)>[\s\S]*?<\/iframe>/gi;
const SRC_ATTRIBUTE = /\bsrc\s*=\s*["']([^"']+)["']/i;
let sanitizerSequence = 0;

interface ProtectedMarkup {
  placeholder: string;
  html: string;
}

function createNonce(): string {
  return globalThis.crypto?.randomUUID?.().replaceAll('-', '') ?? `${Date.now()}${sanitizerSequence++}`;
}

function createPlaceholder(kind: string, index: number): string {
  return `BLOG_${kind}_${createNonce()}_${index}_END`;
}

function renderSafeIframe(embed: { src: string; provider: string }): string {
  const src = embed.src.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const title = `Video de ${embed.provider}`;
  return `<iframe class="blog-video-embed" src="${src}" title="${title}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
}

/** Contenedor en un documento sin ventana: no carga recursos ni ejecuta scripts. */
function createInertContainer(document: Document, html: string): HTMLElement {
  const inert = document.implementation.createHTMLDocument('');
  const container = inert.createElement('div');
  container.innerHTML = html;
  return container;
}

// ---------------------------------------------------------------------------
// CSS en línea
// ---------------------------------------------------------------------------

const UNSAFE_CSS_VALUE = /url\s*\(|expression\s*\(|javascript:|vbscript:|@import|behavior|-moz-binding|\\|<|>/i;

/** Propiedades de presentación permitidas (se aceptan sus variantes `-top`, `-left`, etc.). */
const ALLOWED_CSS_PROPERTIES = [
  'color',
  'background-color',
  'text-align',
  'text-decoration',
  'text-decoration-line',
  'text-decoration-color',
  'text-decoration-style',
  'text-transform',
  'text-indent',
  'font-weight',
  'font-style',
  'font-size',
  'font-family',
  'font-variant',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'white-space',
  'vertical-align',
  'width',
  'min-width',
  'max-width',
  'height',
  'min-height',
  'max-height',
  'margin',
  'padding',
  'border',
  'border-radius',
  'border-collapse',
  'border-spacing',
  'list-style-type',
  'float',
  'clear',
  'display',
  'opacity',
  'object-fit',
];

/** `display` no puede usarse para superponer contenido; solo valores de flujo normal. */
const ALLOWED_DISPLAY = new Set(['block', 'inline', 'inline-block', 'none', 'table', 'table-row', 'table-cell', 'list-item', 'flex', 'inline-flex', 'grid']);

function isAllowedCssProperty(property: string): boolean {
  return ALLOWED_CSS_PROPERTIES.some((allowed) => property === allowed || property.startsWith(`${allowed}-`));
}

function sanitizeInlineStyle(element: HTMLElement): string {
  const style = element.style;
  const declarations: string[] = [];
  for (let index = 0; index < style.length; index++) {
    const property = style[index];
    const value = style.getPropertyValue(property).trim();
    if (!value || !isAllowedCssProperty(property) || UNSAFE_CSS_VALUE.test(value)) continue;
    if (property === 'display' && !ALLOWED_DISPLAY.has(value)) continue;
    declarations.push(`${property}: ${value}`);
  }
  return declarations.join('; ');
}

/**
 * Angular quita el atributo `style`. Antes de sanitizar se valida cada estilo
 * y se deja un marcador de clase (las clases sí sobreviven) para restaurarlo.
 */
function stashInlineStyles(container: HTMLElement): Map<string, string> {
  const styles = new Map<string, string>();
  const nonce = createNonce();
  container.querySelectorAll<HTMLElement>('[style]').forEach((element, index) => {
    let css = '';
    try {
      css = sanitizeInlineStyle(element);
    } catch {
      css = '';
    }
    element.removeAttribute('style');
    if (!css) return;
    const marker = `blog-inline-style-${nonce}-${index}`;
    element.classList.add(marker);
    styles.set(marker, css);
  });
  return styles;
}

function restoreInlineStyles(container: HTMLElement, styles: Map<string, string>): void {
  styles.forEach((css, marker) => {
    container.querySelectorAll<HTMLElement>(`.${marker}`).forEach((element) => {
      element.classList.remove(marker);
      if (element.classList.length === 0) element.removeAttribute('class');
      element.setAttribute('style', css);
    });
  });
}

// ---------------------------------------------------------------------------
// KaTeX
// ---------------------------------------------------------------------------

const KATEX_TAGS = new Set([
  'span', 'math', 'semantics', 'annotation', 'mrow', 'mi', 'mo', 'mn', 'ms', 'mtext', 'mspace',
  'msup', 'msub', 'msubsup', 'mfrac', 'msqrt', 'mroot', 'mover', 'munder', 'munderover',
  'mtable', 'mtr', 'mtd', 'mstyle', 'mpadded', 'mphantom', 'menclose', 'mglyph', 'mlabeledtr',
  'svg', 'path', 'line', 'rect', 'g',
]);

const KATEX_ATTRIBUTES = new Set([
  'class', 'style', 'aria-hidden', 'xmlns', 'encoding', 'mathvariant', 'stretchy', 'fence',
  'separator', 'lspace', 'rspace', 'accent', 'accentunder', 'movablelimits', 'minsize', 'maxsize',
  'width', 'height', 'depth', 'voffset', 'linethickness', 'columnalign', 'rowalign', 'rowspacing',
  'columnspacing', 'rowlines', 'columnlines', 'scriptlevel', 'displaystyle', 'display', 'notation',
  'viewbox', 'preserveaspectratio', 'd', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'stroke-width',
  'symmetric', 'largeop', 'framespacing', 'side', 'mathcolor', 'mathbackground',
]);

/** Solo se confía en un bloque `.katex` si todo su árbol es exactamente lo que KaTeX produce. */
function isTrustedKatexTree(root: Element): boolean {
  const elements = [root, ...Array.from(root.querySelectorAll('*'))];
  return elements.every((element) => {
    if (!KATEX_TAGS.has(element.localName.toLowerCase())) return false;
    return element.getAttributeNames().every((name) => {
      const attribute = name.toLowerCase();
      if (!KATEX_ATTRIBUTES.has(attribute)) return false;
      return !UNSAFE_CSS_VALUE.test(element.getAttribute(name) ?? '');
    });
  });
}

function protectKatexMarkup(container: HTMLElement, protectedMarkup: ProtectedMarkup[]): void {
  const mathBlocks = Array.from(container.querySelectorAll('.katex-display, .katex')).filter(
    (element) => !element.parentElement?.closest('.katex-display, .katex'),
  );
  mathBlocks.forEach((element) => {
    if (!isTrustedKatexTree(element)) return;
    const placeholder = createPlaceholder('KATEX', protectedMarkup.length);
    protectedMarkup.push({ placeholder, html: element.outerHTML });
    element.replaceWith(container.ownerDocument.createTextNode(placeholder));
  });
}

// ---------------------------------------------------------------------------
// Enlaces
// ---------------------------------------------------------------------------

function secureLinks(container: HTMLElement): void {
  container.querySelectorAll('a[target]').forEach((link) => {
    if (link.getAttribute('target')?.toLowerCase() !== '_blank') return;
    const rel = new Set((link.getAttribute('rel') ?? '').split(/\s+/).filter(Boolean));
    rel.add('noopener');
    rel.add('noreferrer');
    link.setAttribute('rel', [...rel].join(' '));
  });
}

// ---------------------------------------------------------------------------

export function sanitizeBlogMarkdownHtml(
  sanitizer: DomSanitizer,
  html: string,
  document: Document,
): string {
  const protectedMarkup: ProtectedMarkup[] = [];
  const htmlWithPlaceholders = html.replace(IFRAME_PATTERN, (iframe, attributes: string) => {
    const source = SRC_ATTRIBUTE.exec(attributes)?.[1]?.replaceAll('&amp;', '&');
    if (!source) return iframe;

    const embed = getAllowedBlogVideoEmbed(source);
    if (!embed) return iframe;

    const placeholder = createPlaceholder('VIDEO_FRAME', protectedMarkup.length);
    protectedMarkup.push({ placeholder, html: renderSafeIframe(embed) });
    return placeholder;
  });

  const container = createInertContainer(document, htmlWithPlaceholders);
  protectKatexMarkup(container, protectedMarkup);
  const styles = stashInlineStyles(container);

  const sanitized = sanitizer.sanitize(SecurityContext.HTML, container.innerHTML) ?? '';

  const result = createInertContainer(document, sanitized);
  restoreInlineStyles(result, styles);
  secureLinks(result);

  return protectedMarkup.reduce(
    (output, markup) => output.replace(markup.placeholder, markup.html),
    result.innerHTML,
  );
}
