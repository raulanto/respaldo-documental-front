/** Posición del editor expresada en líneas del documento (1 = primera línea; admite fracciones). */
export interface EditorScrollPosition {
  /** Línea visible en el borde superior del editor. */
  line: number;
  /** Línea que queda en el borde superior cuando el editor llega al final. */
  lastTopLine: number;
}

export type MarkdownAnchorKind = 'heading' | 'media';

/** Bloque del Markdown fuente que se puede ubicar también en la vista previa. */
export interface MarkdownSourceAnchor {
  kind: MarkdownAnchorKind;
  line: number;
}

/** El mismo bloque ya renderizado; `top` es su posición dentro del panel desplazable. */
export interface MarkdownPreviewAnchor {
  kind: MarkdownAnchorKind;
  top: number;
}

/** Elementos de la vista previa que corresponden a `extractMarkdownAnchors`, en orden del documento. */
export const PREVIEW_ANCHOR_SELECTOR =
  '.markdown-preview__content :is(h1, h2, h3, h4, h5, h6, img, .blog-video, .blog-video-embed)';

const FENCE = /^ {0,3}(?:>\s?)*(`{3,}|~{3,})/;
const ATX_HEADING = /^ {0,3}(?:>\s?)*#{1,6}(?:\s|$)/;
const HTML_HEADING = /^\s*<h[1-6][\s>]/i;
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-{2,})\s*$/;
const NOT_SETEXT_TEXT = /^\s*(?:$|[-*+>|#]|\d+[.)]\s|:::)/;
const MEDIA = /!\[[^\]]*\][([]|<img[\s>]|::video\[/gi;
const INLINE_CODE = /`[^`]*`/g;

/** Ubica títulos, imágenes y videos del Markdown, ignorando lo que esté dentro de bloques de código. */
export function extractMarkdownAnchors(markdown: string): MarkdownSourceAnchor[] {
  const lines = markdown.split(/\r?\n/);
  const anchors: MarkdownSourceAnchor[] = [];
  let openFence: string | null = null;

  lines.forEach((text, index) => {
    const fence = FENCE.exec(text)?.[1] ?? null;
    if (openFence !== null) {
      const closes =
        fence !== null &&
        fence[0] === openFence[0] &&
        fence.length >= openFence.length &&
        text.trim().endsWith(fence);
      if (closes) openFence = null;
      return;
    }
    if (fence !== null) {
      openFence = fence;
      return;
    }

    const line = index + 1;
    const isSetext =
      !NOT_SETEXT_TEXT.test(text) && SETEXT_UNDERLINE.test(lines[index + 1] ?? '');
    if (ATX_HEADING.test(text) || HTML_HEADING.test(text) || isSetext) {
      anchors.push({ kind: 'heading', line });
    }
    for (const _ of text.replace(INLINE_CODE, '').matchAll(MEDIA)) {
      anchors.push({ kind: 'media', line });
    }
  });

  return anchors;
}

/**
 * Empareja fuente y vista previa por orden de aparición. Si el sanitizador o HTML
 * escrito a mano desalinean las imágenes, se conservan solo los títulos.
 */
function matchAnchors(
  source: readonly MarkdownSourceAnchor[],
  preview: readonly MarkdownPreviewAnchor[],
): [line: number, top: number][] {
  if (source.length === preview.length && source.every((a, i) => a.kind === preview[i].kind)) {
    return source.map((anchor, index) => [anchor.line, preview[index].top]);
  }

  const sourceHeadings = source.filter((anchor) => anchor.kind === 'heading');
  const previewHeadings = preview.filter((anchor) => anchor.kind === 'heading');
  return sourceHeadings.length === previewHeadings.length
    ? sourceHeadings.map((anchor, index) => [anchor.line, previewHeadings[index].top])
    : [];
}

/**
 * Convierte la línea superior del editor en el `scrollTop` de la vista previa.
 * Interpola entre bloques conocidos porque una imagen ocupa una línea en el código
 * pero mucho más alto al renderizarse: una proporción simple se desfasaría.
 */
export function resolvePreviewScrollTop(
  position: EditorScrollPosition,
  maxScrollTop: number,
  source: readonly MarkdownSourceAnchor[],
  preview: readonly MarkdownPreviewAnchor[],
): number {
  const { line, lastTopLine } = position;
  if (maxScrollTop <= 0 || lastTopLine <= 1) return 0;

  const points: [line: number, top: number][] = [[1, 0]];
  for (const [anchorLine, top] of matchAnchors(source, preview)) {
    const [previousLine, previousTop] = points[points.length - 1];
    if (anchorLine <= previousLine || anchorLine >= lastTopLine) continue;
    points.push([anchorLine, Math.min(Math.max(top, previousTop), maxScrollTop)]);
  }
  points.push([lastTopLine, maxScrollTop]);

  const target = Math.min(Math.max(line, 1), lastTopLine);
  const endIndex = points.findIndex(([pointLine]) => pointLine >= target);
  if (endIndex <= 0) return 0;

  const [startLine, startTop] = points[endIndex - 1];
  const [endLine, endTop] = points[endIndex];
  return startTop + ((target - startLine) / (endLine - startLine)) * (endTop - startTop);
}
