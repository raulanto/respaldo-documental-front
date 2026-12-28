import type { MarkedExtension, Token, Tokens, TokenizerAndRendererExtension } from 'marked';

const TOKEN_NAME = 'blog-alignment';
const ALIGNMENT_SYNTAX =
  /^:::(left|center|right|justify)[ \t]*\r?\n([\s\S]*?)\r?\n:::[ \t]*(?:\r?\n|$)/;

type TextAlignment = 'left' | 'center' | 'right' | 'justify';

interface AlignmentToken extends Tokens.Generic {
  alignment: TextAlignment;
  tokens: Token[];
}

function isTextAlignment(value: unknown): value is TextAlignment {
  return value === 'left' || value === 'center' || value === 'right' || value === 'justify';
}

function isAlignmentToken(token: Tokens.Generic): token is AlignmentToken {
  const alignment: unknown = Object.getOwnPropertyDescriptor(token, 'alignment')?.value;
  const tokens: unknown = Object.getOwnPropertyDescriptor(token, 'tokens')?.value;
  return token.type === TOKEN_NAME && isTextAlignment(alignment) && Array.isArray(tokens);
}

export function createTextAlignmentMarkedExtension(): MarkedExtension {
  const alignmentExtension: TokenizerAndRendererExtension = {
    name: TOKEN_NAME,
    level: 'block',
    start(source) {
      const markerIndex = source.indexOf(':::');
      return markerIndex === -1 ? undefined : markerIndex;
    },
    tokenizer(source) {
      const match = ALIGNMENT_SYNTAX.exec(source);
      if (!match || !isTextAlignment(match[1])) return undefined;

      return {
        type: TOKEN_NAME,
        raw: match[0],
        alignment: match[1],
        tokens: this.lexer.blockTokens(match[2], []),
      };
    },
    childTokens: ['tokens'],
    renderer(token) {
      if (!isAlignmentToken(token)) return false;
      return `<div class="blog-markdown-align-${token.alignment}">${this.parser.parse(token.tokens)}</div>`;
    },
  };

  return { extensions: [alignmentExtension] };
}
