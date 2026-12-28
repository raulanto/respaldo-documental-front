import { DOCUMENT } from '@angular/common';
import { inject, Provider } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Renderer } from 'marked';
import { environment } from '@env/environment';
import { MARKED_EXTENSIONS, MARKED_OPTIONS, provideMarkdown, SANITIZE } from 'ngx-markdown';
import { createBlogVideoMarkedExtension } from '../video-markdown.extension/video-markdown.extension';
import { sanitizeBlogMarkdownHtml } from '../markdown-html-sanitizer/markdown-html-sanitizer';
import { createTextAlignmentMarkedExtension } from '../text-alignment-markdown.extension/text-alignment-markdown.extension';
import { createPageBreakMarkedExtension } from '../page-break-markdown.extension/page-break-markdown.extension';
import { createListStyleMarkedExtension } from '../list-style-markdown.extension/list-style-markdown.extension';

const ownedVideoOrigins = environment.NG_APP_URL_AUTH
  ? [new URL(environment.NG_APP_URL_AUTH).origin]
  : [];

/**
 * El HTML escrito dentro del Markdown se renderiza (renderer por omisión de
 * `marked`). La seguridad la garantiza `sanitizeBlogMarkdownHtml` (token
 * `SANITIZE`), que se ejecuta siempre sobre el HTML final.
 */
export function provideBlogMarkdown(): Provider[] {
  return provideMarkdown({
    markedOptions: {
      provide: MARKED_OPTIONS,
      useFactory: () => ({ renderer: new Renderer() }),
    },
    markedExtensions: [
      {
        provide: MARKED_EXTENSIONS,
        useValue: createBlogVideoMarkedExtension(ownedVideoOrigins),
        multi: true,
      },
      {
        provide: MARKED_EXTENSIONS,
        useValue: createTextAlignmentMarkedExtension(),
        multi: true,
      },
      {
        provide: MARKED_EXTENSIONS,
        useValue: createPageBreakMarkedExtension(),
        multi: true,
      },
      {
        provide: MARKED_EXTENSIONS,
        useValue: createListStyleMarkedExtension(),
        multi: true,
      },
    ],
    sanitize: {
      provide: SANITIZE,
      useFactory: () => {
        const sanitizer = inject(DomSanitizer);
        const document = inject(DOCUMENT);
        return (html: string) => sanitizeBlogMarkdownHtml(sanitizer, html, document);
      },
    },
  });
}
