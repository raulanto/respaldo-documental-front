import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { MarkdownService } from 'ngx-markdown';

@Injectable({ providedIn: 'root' })
export class MarkdownBrowserPlugins {
    private readonly document = inject(DOCUMENT);
    private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    private loadPromise: Promise<void> | null = null;

    load(): Promise<void> {
        if (!this.isBrowser) return Promise.resolve();
        this.loadPromise ??= this.loadPlugins();
        return this.loadPromise;
    }

    private async loadPlugins(): Promise<void> {
        const [mermaid, clipboard, , prism, markedKatexModule, katexModule] = await Promise.all([
            import('mermaid'),
            import('clipboard'),
            this.loadEmojiToolkit(),
            import('prismjs'),
            import('marked-katex-extension'),
            import('katex'),
        ]);

        Reflect.set(globalThis, 'mermaid', mermaid.default);
        Reflect.set(globalThis, 'ClipboardJS', clipboard.default);
        Reflect.set(globalThis, 'Prism', prism.default);

        const katex = (katexModule as { default?: unknown }).default ?? katexModule;
        Reflect.set(globalThis, 'katex', katex);

        const markedKatex =
            (markedKatexModule as { default?: unknown }).default ?? markedKatexModule;
        Reflect.set(MarkdownService.prototype, 'markedKatex', markedKatex);
    }

    private loadEmojiToolkit(): Promise<void> {
        const globalName = 'joypixels';
        if (Reflect.get(globalThis, globalName)) return Promise.resolve();

        return new Promise((resolve, reject) => {
            const script = this.document.createElement('script');
            script.src = new URL('assets/vendor/joypixels.min.js', this.document.baseURI).href;
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('No se pudo cargar el soporte de emojis.'));
            this.document.head.appendChild(script);
        });
    }
}
