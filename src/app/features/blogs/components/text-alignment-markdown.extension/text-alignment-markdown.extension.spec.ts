import { Marked } from 'marked';
import { describe, expect, it } from 'vitest';
import { createTextAlignmentMarkedExtension } from './text-alignment-markdown.extension';

describe('text-aligned Markdown renderer', () => {
  it('preserves nested Markdown formatting for each alignment', async () => {
    const markdown = new Marked().use(createTextAlignmentMarkedExtension());

    for (const alignment of ['left', 'center', 'right', 'justify'] as const) {
      const html = await markdown.parse(`:::${alignment}\n**Texto alineado**\n:::`);

      expect(html).toContain(`<div class="blog-markdown-align-${alignment}">`);
      expect(html).toContain('<strong>Texto alineado</strong>');
      expect(html).toContain('</div>');
    }
  });
});
