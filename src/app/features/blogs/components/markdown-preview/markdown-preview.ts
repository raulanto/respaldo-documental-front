import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  OnInit,
  PLATFORM_ID,
  signal,
  ViewEncapsulation,
  ViewChild,
} from '@angular/core';
import { MarkdownComponent, type MermaidAPI } from 'ngx-markdown';
import { MarkdownBrowserPlugins } from '../markdown-browser-plugins/markdown-browser-plugins';
import { ImageViewerComponent, ViewerImage } from '../image-viewer/image-viewer';

interface TocItem {
  id: string;
  label: string;
  level: number;
}


@Component({
  selector: 'app-markdown-preview',
  imports: [MarkdownComponent, ImageViewerComponent],
  templateUrl: './markdown-preview.html',
  styleUrl: './markdown-preview.scss',
  encapsulation: ViewEncapsulation.None,
})
export class MarkdownPreview implements OnInit {
  private readonly document = inject(DOCUMENT);
  private readonly plugins = inject(MarkdownBrowserPlugins);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  readonly isDarkTheme = signal(false);

  readonly markdown = input('');
  readonly showToc = input(true);
  readonly tocPosition = input<'lateral' | 'superior' | 'dividido'>('lateral');
  readonly toc = signal<TocItem[]>([]);
  /**
   * "dividido": el índice de la izquierda lista el nivel de título más alto que de verdad
   * aparece en el documento (no siempre H1: muchos documentos arrancan en H2 porque el
   * título ya lo muestra el encabezado de la página); el subíndice de la derecha lleva
   * el resto.
   */
  readonly topLevel = computed(() => {
    const levels = this.toc().map((item) => item.level);
    return levels.length ? Math.min(...levels) : 1;
  });
  readonly tocTop = computed(() => this.toc().filter((item) => item.level === this.topLevel()));
  /**
   * "dividido": sección de nivel superior que se muestra como "página" (el resto queda oculto
   * en el DOM, no solo desplazado), para que Anterior/Siguiente naveguen entre páginas reales.
   */
  readonly currentBlockId = signal<string | null>(null);
  /** Solo las subsecciones de la página activa, no las de todo el documento. */
  readonly tocRest = computed(() => {
    const items = this.toc();
    const topLevel = this.topLevel();
    const startIndex = items.findIndex((item) => item.id === this.currentBlockId());
    if (startIndex === -1) return [];
    const result: TocItem[] = [];
    for (let i = startIndex + 1; i < items.length; i++) {
      if (items[i].level === topLevel) break;
      result.push(items[i]);
    }
    return result;
  });
  readonly nextTopId = computed<string | null>(() => {
    const top = this.tocTop();
    const index = top.findIndex((item) => item.id === this.currentBlockId());
    return index >= 0 && index < top.length - 1 ? top[index + 1].id : null;
  });
  readonly prevTopId = computed<string | null>(() => {
    const top = this.tocTop();
    const index = top.findIndex((item) => item.id === this.currentBlockId());
    return index > 0 ? top[index - 1].id : null;
  });
  /** Sección del índice que corresponde a lo que se está leyendo (subíndice de la página activa). */
  readonly activeId = signal<string | null>(null);
  private headingElements: HTMLElement[] = [];
  /** En modo "dividido", el div envoltorio de cada página, por id de su título de nivel superior. */
  private readonly blockElements = new Map<string, HTMLElement>();
  private spyFrame = 0;
  /** Tras un clic en el índice se respeta esa sección hasta que termine el desplazamiento. */
  private lockedUntil = 0;
  readonly pluginsReady = signal(false);
  readonly pluginError = signal('');
  /** Imágenes del contenido, en orden, para navegar entre ellas en el visor. */
  readonly images = signal<ViewerImage[]>([]);
  readonly mermaidOptions = computed<MermaidAPI.MermaidConfig>(() => ({
    startOnLoad: false,
    theme: this.isDarkTheme() ? 'dark' : 'default',
  }));

  @ViewChild('content') private content?: ElementRef<HTMLElement>;
  @ViewChild('tocNav') private tocNav?: ElementRef<HTMLElement>;
  @ViewChild(ImageViewerComponent) private imageViewer?: ImageViewerComponent;

  constructor() {
    if (this.isBrowser) {
      this.isDarkTheme.set(this.document.documentElement.classList.contains('dark-mode'));
      const observer = new MutationObserver(() => {
        this.isDarkTheme.set(this.document.documentElement.classList.contains('dark-mode'));
      });
      observer.observe(this.document.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      });
      this.destroyRef.onDestroy(() => observer.disconnect());

      // Seguimiento de la sección visible. El scroll puede ser de la ventana (lector público)
      // o de `mat-sidenav-content` (dashboard): en fase de captura se recibe el de cualquiera.
      const view = this.document.defaultView;
      if (view) {
        const onScroll = () => {
          if (this.spyFrame) return;
          this.spyFrame = view.requestAnimationFrame(() => {
            this.spyFrame = 0;
            this.updateActiveHeading();
          });
        };
        this.document.addEventListener('scroll', onScroll, { passive: true, capture: true });
        view.addEventListener('resize', onScroll, { passive: true });
        this.destroyRef.onDestroy(() => {
          this.document.removeEventListener('scroll', onScroll, { capture: true });
          view.removeEventListener('resize', onScroll);
          if (this.spyFrame) view.cancelAnimationFrame(this.spyFrame);
        });
      }
    }

    // Modo "dividido": solo la página activa queda en el flujo; el resto se oculta por completo
    // (no solo fuera de pantalla) para que Anterior/Siguiente sean una paginación real.
    effect(() => this.syncBlockVisibility());
  }

  private syncBlockVisibility(): void {
    const active = this.currentBlockId();
    for (const [id, block] of this.blockElements) {
      block.style.display = id === active ? '' : 'none';
    }
  }

  onTocLinkClick(id: string): void {
    this.lockedUntil = Date.now() + 800;
    this.setActive(id);
  }

  /** Clic en una página (índice de la izquierda o Anterior/Siguiente) en modo "dividido". */
  onChapterLinkClick(event: MouseEvent, id: string): void {
    event.preventDefault();
    this.lockedUntil = Date.now() + 800;
    this.currentBlockId.set(id);
    this.activeId.set(id);
    // El bloque se oculta/muestra en el próximo tick (effect); recién ahí tiene sentido desplazar.
    this.document.defaultView?.requestAnimationFrame(() => {
      this.content?.nativeElement.scrollIntoView({ block: 'start', behavior: this.scrollBehavior() });
    });
  }

  /** La sección activa es el último título visible que ya pasó la parte superior. */
  private updateActiveHeading(): void {
    if (this.headingElements.length === 0 || Date.now() < this.lockedUntil) return;
    const view = this.document.defaultView;
    if (!view) return;
    // En modo "dividido" los títulos de páginas no activas están ocultos (display: none):
    // no cuentan para el seguimiento del scroll, solo las de la página visible.
    const headings =
      this.tocPosition() === 'dividido'
        ? this.headingElements.filter((heading) => heading.offsetParent !== null)
        : this.headingElements;
    if (headings.length === 0) return;
    // Margen superior: barra de la app / encabezado público + un respiro.
    const threshold = Math.min(160, view.innerHeight * 0.3);
    let active: HTMLElement | null = null;
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top - threshold <= 0) active = heading;
      else break;
    }
    // Al final del documento los últimos títulos quizá nunca lleguen arriba: se marca el último.
    const last = headings[headings.length - 1];
    if (last.getBoundingClientRect().bottom < view.innerHeight * 0.6) {
      const contentBottom = this.content?.nativeElement.getBoundingClientRect().bottom ?? Infinity;
      if (contentBottom <= view.innerHeight + 4) active = last;
    }
    this.setActive((active ?? headings[0]).id);
  }

  private setActive(id: string): void {
    if (this.activeId() === id) return;
    this.activeId.set(id);
    this.revealActiveTocItem(id);
  }

  private scrollBehavior(): ScrollBehavior {
    return this.document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }

  /** Desplaza solo el índice (no la página) para que la sección activa quede a la vista. */
  private revealActiveTocItem(id: string): void {
    const nav = this.tocNav?.nativeElement;
    if (!nav || nav.scrollHeight <= nav.clientHeight + 1) return;
    const link = nav.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(id)}"]`);
    if (!link) return;
    const navRect = nav.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const margin = nav.clientHeight * 0.25;
    if (linkRect.top < navRect.top + margin || linkRect.bottom > navRect.bottom - margin) {
      const target = nav.scrollTop + (linkRect.top - navRect.top) - nav.clientHeight / 3;
      nav.scrollTo({ top: Math.max(0, target), behavior: this.scrollBehavior() });
    }
  }

  ngOnInit(): void {
    void this.plugins.load().then(
      () => this.pluginsReady.set(true),
      (error: unknown) => {
        this.pluginError.set(
          error instanceof Error ? error.message : 'No se pudieron cargar las extensiones Markdown.',
        );
      },
    );
  }

  onMarkdownReady(): void {
    this.prepareImages();
    this.rebuildToc();
  }

  onMarkdownError(error: string | Error): void {
    this.pluginError.set(error instanceof Error ? error.message : error);
  }

  /**
   * `<base href="/">` makes a bare `#id` resolve to `/#id` instead of the current
   * route, turning every TOC click into a real navigation to "/". Anchoring the
   * fragment to the current path keeps it a same-document scroll.
   */
  tocHref(id: string): string {
    if (!this.isBrowser) return `#${id}`;
    const { pathname, search } = this.document.location;
    return `${pathname}${search}#${id}`;
  }

  onContentClick(event: MouseEvent): void {
    const image = (event.target as HTMLElement).closest('img');
    if (!(image instanceof HTMLImageElement)) return;
    event.preventDefault();
    this.openImage(image);
  }

  onContentKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const image = (event.target as HTMLElement).closest('img');
    if (!(image instanceof HTMLImageElement)) return;
    event.preventDefault();
    this.openImage(image);
  }

  private openImage(image: HTMLImageElement): void {
    const index = Number(image.dataset['viewerIndex']);
    if (!Number.isInteger(index)) return;
    this.imageViewer?.open(index);
  }

  private prepareImages(): void {
    const elements = this.content?.nativeElement.querySelectorAll('img') ?? [];
    const images: ViewerImage[] = [];
    elements.forEach((image) => {
      image.loading = 'lazy';
      image.tabIndex = 0;
      image.dataset['viewerIndex'] = String(images.length);
      image.setAttribute('role', 'button');
      image.setAttribute('aria-haspopup', 'dialog');
      image.setAttribute('aria-label', image.alt ? `Ampliar imagen: ${image.alt}` : 'Ampliar imagen');
      images.push({ src: image.currentSrc || image.src, alt: image.alt });
    });
    this.images.set(images);
  }

  private rebuildToc(): void {
    const headings = this.content?.nativeElement.querySelectorAll<HTMLElement>(
      'h1, h2, h3, h4, h5, h6',
    );
    if (!headings) return;

    const usedIds = new Set<string>();
    const items: TocItem[] = [];
    headings.forEach(heading => {
      const label = heading.textContent?.trim();
      if (!label) return;
      const baseId = heading.id || this.slugify(label) || 'seccion';
      let id = baseId;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${baseId}-${suffix++}`;
      }
      usedIds.add(id);
      heading.id = id;
      items.push({ id, label, level: Number(heading.tagName.slice(1)) });
    });
    this.headingElements = Array.from(headings).filter((heading) => !!heading.textContent?.trim());
    this.toc.set(items);

    if (this.tocPosition() === 'dividido') {
      const top = this.tocTop();
      if (!top.some((item) => item.id === this.currentBlockId())) {
        this.currentBlockId.set(top[0]?.id ?? null);
      }
      this.buildBlocks();
    }

    // Primer cálculo cuando el índice ya está pintado.
    this.document.defaultView?.requestAnimationFrame(() => this.updateActiveHeading());
  }

  /**
   * Envuelve cada página (título de nivel superior + lo que le sigue hasta el próximo del
   * mismo nivel) en un div propio, para poder ocultar/mostrar páginas completas en vez de
   * solo desplazar el scroll dentro de un documento largo.
   */
  private buildBlocks(): void {
    this.blockElements.clear();
    const host = this.content?.nativeElement.querySelector<HTMLElement>('markdown');
    const top = this.tocTop();
    if (!host || top.length === 0) return;
    const tagName = `h${this.topLevel()}`;
    let wrapper: HTMLElement | null = null;
    let blockId: string | null = top[0].id;
    for (const node of Array.from(host.childNodes)) {
      if (node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).tagName.toLowerCase() === tagName) {
        wrapper = null;
        blockId = (node as HTMLElement).id || blockId;
      }
      if (!wrapper) {
        wrapper = this.document.createElement('div');
        wrapper.className = 'markdown-preview__block';
        host.insertBefore(wrapper, node);
        if (blockId) this.blockElements.set(blockId, wrapper);
      }
      wrapper.appendChild(node);
    }
    this.syncBlockVisibility();
  }

  private slugify(value: string): string {
    return value
      .toLocaleLowerCase('es-MX')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
      .replace(/^-|-$/g, '');
  }
}
