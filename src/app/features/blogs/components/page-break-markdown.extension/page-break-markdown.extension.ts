import type { MarkedExtension, TokenizerAndRendererExtension } from 'marked';

const TOKEN_NAME = 'blog-page-break';
const PAGE_BREAK_SYNTAX = /^:::pagebreak[ \t]*(?:\r?\n|$)/;

export function createPageBreakMarkedExtension(): MarkedExtension {
  const pageBreakExtension: TokenizerAndRendererExtension = {
    name: TOKEN_NAME,
    level: 'block',
    start(source) {
      const markerIndex = source.indexOf(':::pagebreak');
      return markerIndex === -1 ? undefined : markerIndex;
    },
    tokenizer(source) {
      const match = PAGE_BREAK_SYNTAX.exec(source);
      if (!match) return undefined;
      return { type: TOKEN_NAME, raw: match[0] };
    },
    renderer(token) {
      if (token.type !== TOKEN_NAME) return false;
      return '<div class="blog-markdown-page-break" role="separator" aria-label="Salto de página"><span>Salto de página</span></div>';
    },
  };

  return { extensions: [pageBreakExtension] };
}
