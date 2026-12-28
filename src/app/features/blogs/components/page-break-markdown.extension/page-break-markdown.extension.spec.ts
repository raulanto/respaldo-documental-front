import { Marked } from 'marked';
import { describe, expect, it } from 'vitest';
import { createPageBreakMarkedExtension } from './page-break-markdown.extension';

describe('page break Markdown renderer', () => {
  it('renders a marked page break between paragraphs', async () => {
    const markdown = new Marked().use(createPageBreakMarkedExtension());
    const html = await markdown.parse('Antes.\n\n:::pagebreak\n\nDespués.');

    expect(html).toContain('<p>Antes.</p>');
    expect(html).toContain(
      '<div class="blog-markdown-page-break" role="separator" aria-label="Salto de página"><span>Salto de página</span></div>',
    );
    expect(html).toContain('<p>Después.</p>');
  });
});
