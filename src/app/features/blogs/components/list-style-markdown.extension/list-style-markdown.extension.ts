import type { MarkedExtension, Token, Tokens, TokenizerAndRendererExtension } from 'marked';

/**
 * Estilos de viñeta/numeración para listas. En Markdown se escriben envolviendo la lista:
 *
 * ```
 * :::lista-romanos-mayusculas
 * 1. Primer punto
 * 2. Segundo punto
 * :::
 * ```
 *
 * `numeros` y `puntos` son los estilos nativos de Markdown (`1.` y `-`) y no necesitan bloque.
 * Solo cambia la lista de primer nivel; las listas anidadas conservan su estilo por defecto.
 */
export interface BlogListStyle {
  key: string;
  label: string;
  /** Ejemplo de cómo se ven las viñetas, para el menú. */
  example: string;
  /** Lista numerada (`1.`) o de viñetas (`-`). */
  ordered: boolean;
  /** Estilo nativo de Markdown: se inserta sin bloque `:::lista-…`. */
  native?: boolean;
}

export const BLOG_LIST_STYLES: readonly BlogListStyle[] = [
  { key: 'puntos', label: 'Viñetas (puntos)', example: '• • •', ordered: false, native: true },
  { key: 'circulos', label: 'Círculos', example: '◦ ◦ ◦', ordered: false },
  { key: 'cuadros', label: 'Cuadros', example: '▪ ▪ ▪', ordered: false },
  { key: 'guiones', label: 'Guiones', example: '– – –', ordered: false },
  { key: 'flechas', label: 'Flechas', example: '→ → →', ordered: false },
  { key: 'palomitas', label: 'Palomitas', example: '✓ ✓ ✓', ordered: false },
  { key: 'numeros', label: 'Números', example: '1. 2. 3.', ordered: true, native: true },
  { key: 'numeros-cero', label: 'Números con cero', example: '01. 02. 03.', ordered: true },
  { key: 'letras', label: 'Letras minúsculas', example: 'a. b. c.', ordered: true },
  { key: 'letras-mayusculas', label: 'Letras mayúsculas', example: 'A. B. C.', ordered: true },
  { key: 'romanos', label: 'Números romanos minúsculos', example: 'i. ii. iii.', ordered: true },
  { key: 'romanos-mayusculas', label: 'Números romanos mayúsculos', example: 'I. II. III.', ordered: true },
];

const STYLE_KEYS = new Set(BLOG_LIST_STYLES.map((style) => style.key));
const TOKEN_NAME = 'blog-list-style';
const LIST_STYLE_SYNTAX = /^:::lista-([a-z-]+)[ \t]*\r?\n([\s\S]*?)\r?\n:::[ \t]*(?:\r?\n|$)/;

interface ListStyleToken extends Tokens.Generic {
  listStyle: string;
  tokens: Token[];
}

function isListStyleToken(token: Tokens.Generic): token is ListStyleToken {
  const listStyle: unknown = Object.getOwnPropertyDescriptor(token, 'listStyle')?.value;
  const tokens: unknown = Object.getOwnPropertyDescriptor(token, 'tokens')?.value;
  return token.type === TOKEN_NAME && typeof listStyle === 'string' && STYLE_KEYS.has(listStyle) && Array.isArray(tokens);
}

export function createListStyleMarkedExtension(): MarkedExtension {
  const listStyleExtension: TokenizerAndRendererExtension = {
    name: TOKEN_NAME,
    level: 'block',
    start(source) {
      const markerIndex = source.indexOf(':::lista-');
      return markerIndex === -1 ? undefined : markerIndex;
    },
    tokenizer(source) {
      const match = LIST_STYLE_SYNTAX.exec(source);
      if (!match || !STYLE_KEYS.has(match[1])) return undefined;

      return {
        type: TOKEN_NAME,
        raw: match[0],
        listStyle: match[1],
        tokens: this.lexer.blockTokens(match[2], []),
      };
    },
    childTokens: ['tokens'],
    renderer(token) {
      if (!isListStyleToken(token)) return false;
      return `<div class="blog-list-style blog-list-style--${token.listStyle}">${this.parser.parse(token.tokens)}</div>`;
    },
  };

  return { extensions: [listStyleExtension] };
}
