import { Marked } from 'marked';
import { describe, expect, it } from 'vitest';
import { createBlogVideoMarkedExtension, renderBlogVideo } from './video-markdown.extension';

describe('blog video Markdown renderer', () => {
  it('renders video files only for an owned origin', () => {
    const html = renderBlogVideo('https://media.example/blogs/demo.mp4', [
      'https://media.example',
    ]);

    expect(html).toContain('<video');
    expect(html).toContain('type="video/mp4"');
  });

  it('embeds YouTube and Vimeo from their allowlisted domains', () => {
    expect(renderBlogVideo('https://youtu.be/abc123xyz00')).toContain(
      'https://www.youtube-nocookie.com/embed/abc123xyz00',
    );
    expect(renderBlogVideo('https://vimeo.com/123456')).toContain(
      'https://player.vimeo.com/video/123456',
    );
  });

  it('renders unknown domains as links and rejects unsafe protocols', () => {
    expect(renderBlogVideo('https://videos.example/watch/demo.mp4')).toContain('<a href=');
    expect(renderBlogVideo('javascript:alert(1)')).not.toContain('href=');
    expect(renderBlogVideo('javascript:alert(1)')).not.toContain('<video');
  });

  it('parses the ::video[url] Markdown syntax', async () => {
    const markdown = new Marked().use(createBlogVideoMarkedExtension());
    const html = await markdown.parse('::video[https://youtu.be/abc123xyz00]');

    expect(html).toContain('<iframe');
    expect(html).toContain('https://www.youtube-nocookie.com/embed/abc123xyz00');
  });
});
