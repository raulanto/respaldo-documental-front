import {
  extractMarkdownAnchors,
  resolvePreviewScrollTop,
  type MarkdownPreviewAnchor,
  type MarkdownSourceAnchor,
} from './markdown-scroll-sync';

describe('extractMarkdownAnchors', () => {
  it('ubica títulos, imágenes y videos con su línea', () => {
    const markdown = ['# Título', '', 'Texto ![foto](a.png)', '', '::video[https://x/v.mp4]'].join('\n');

    expect(extractMarkdownAnchors(markdown)).toEqual([
      { kind: 'heading', line: 1 },
      { kind: 'media', line: 3 },
      { kind: 'media', line: 5 },
    ]);
  });

  it('cuenta cada imagen de una misma línea', () => {
    expect(extractMarkdownAnchors('![a](1.png) ![b](2.png)')).toHaveLength(2);
  });

  it('ignora bloques de código y código en línea', () => {
    const markdown = ['```md', '# No es título', '![no](a.png)', '```', 'Usa `![alt](url)` así'].join('\n');

    expect(extractMarkdownAnchors(markdown)).toEqual([]);
  });

  it('reconoce títulos subrayados sin confundir listas ni separadores', () => {
    const markdown = ['Título', '---', '', '- elemento', '---'].join('\n');

    expect(extractMarkdownAnchors(markdown)).toEqual([{ kind: 'heading', line: 1 }]);
  });
});

describe('resolvePreviewScrollTop', () => {
  const source: MarkdownSourceAnchor[] = [
    { kind: 'heading', line: 11 },
    { kind: 'media', line: 21 },
  ];
  const preview: MarkdownPreviewAnchor[] = [
    { kind: 'heading', top: 100 },
    { kind: 'media', top: 900 },
  ];

  it('lleva cada bloque del editor a su posición en la vista previa', () => {
    expect(resolvePreviewScrollTop({ line: 11, lastTopLine: 41 }, 2000, source, preview)).toBe(100);
    expect(resolvePreviewScrollTop({ line: 21, lastTopLine: 41 }, 2000, source, preview)).toBe(900);
  });

  it('interpola entre dos bloques', () => {
    expect(resolvePreviewScrollTop({ line: 16, lastTopLine: 41 }, 2000, source, preview)).toBe(500);
  });

  it('coincide en el inicio y en el final del documento', () => {
    expect(resolvePreviewScrollTop({ line: 1, lastTopLine: 41 }, 2000, source, preview)).toBe(0);
    expect(resolvePreviewScrollTop({ line: 41, lastTopLine: 41 }, 2000, source, preview)).toBe(2000);
  });

  it('usa solo los títulos si las imágenes no coinciden', () => {
    const headingsOnly: MarkdownPreviewAnchor[] = [{ kind: 'heading', top: 100 }];

    expect(resolvePreviewScrollTop({ line: 11, lastTopLine: 41 }, 2000, source, headingsOnly)).toBe(100);
  });

  it('usa una proporción simple si no hay bloques comparables', () => {
    expect(resolvePreviewScrollTop({ line: 21, lastTopLine: 41 }, 2000, [], [])).toBe(1000);
  });

  it('no desplaza cuando alguno de los paneles no tiene scroll', () => {
    expect(resolvePreviewScrollTop({ line: 5, lastTopLine: 1 }, 2000, source, preview)).toBe(0);
    expect(resolvePreviewScrollTop({ line: 5, lastTopLine: 41 }, 0, source, preview)).toBe(0);
  });
});
