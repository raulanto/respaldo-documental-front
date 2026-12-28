import { ChangeLogComponent } from '../change-log/change-log';
import { DatePipe, DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Component,
  afterNextRender,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { DomSanitizer } from '@angular/platform-browser';
import { finalize } from 'rxjs';
import { AppAvatarComponent, AppButtonComponent, ToastService } from '@shared/ui';
import type { BadgeColor } from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';
import { blogApprovalColor, blogApprovalLabel, isBlogAuthor } from '@/features/blogs/models/blog.models';
import type { Blog } from '@/features/blogs/models/blog.models';
import { BlogsApi } from '@/features/blogs/services/blogs.api';
import {
  BlogTemplate,
  DEFAULT_HEADER_VISIBILITY,
  DEFAULT_PDF_VIEWER,
  PdfContentPriority,
  blogTemplateStyleVars,
} from '@/features/blogs/models/blog-template.models';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { PdfViewerDialog } from '@shared/components/pdf-viewer-dialog/pdf-viewer-dialog';
import { MarkdownPreview } from '../markdown-preview/markdown-preview';
import { DocumentHeaderComponent } from '../document-header/document-header';
import { DocumentStatusComponent } from '../document-status/document-status';
import { ReadingSettingsComponent } from '../reading-settings/reading-settings';
import { ReadingPreferencesStore } from '@/features/blogs/services/reading-preferences.store';
import {
  estimateReadingMinutes,
  isReadingThemeActive,
  readingStyleVars,
} from '@/features/blogs/models/reading-preferences.models';
import { UserDirectoryService } from '@core/services/user-directory.service';
import { BLOG_PERMISSIONS } from '@/features/blogs/models/blog-permissions';

@Component({
  selector: 'app-blog-article',
  host: { style: 'display: block; min-width: 0; max-width: 100%;' },
  imports: [
    DatePipe,
    RouterLink,
    AppAvatarComponent,
    AppButtonComponent,
    MarkdownPreview,
    DocumentHeaderComponent,
    DocumentStatusComponent,
    ReadingSettingsComponent,
    ChangeLogComponent,
    NgxExtendedPdfViewerModule,
  ],
  templateUrl: './blog-article.html',
  styleUrl: './blog-article.scss',
})
export class BlogArticleComponent {
  private readonly document = inject(DOCUMENT);
  /** Nombres de usuario a partir de su ID (revisores, vistas, acuses, autor). */
  readonly users = inject(UserDirectoryService);
  /** El visor de PDF solo corre en el navegador; el template lo usa para no renderizarlo en SSR. */
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly destroyRef = inject(DestroyRef);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly dialog = inject(MatDialog);
  private readonly blogsApi = inject(BlogsApi);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly readingStore = inject(ReadingPreferencesStore);
  private readonly articleRef = viewChild<ElementRef<HTMLElement>>('article');

  readonly blog = input.required<Blog>();
  /** Plantilla de diseño del blog (`blog().plantillaId`), si existe y se pudo cargar. */
  readonly template = input<BlogTemplate | null>(null);
  /** Datos de la última versión (solo documentos, no BLOG); ausentes si quien lee no tiene acceso al historial. */
  readonly version = input<number | string | null>(null);
  readonly versionEstadoLabel = input<string | null>(null);
  readonly versionColor = input<BadgeColor>('neutral');
  readonly grupoRevisor = input<string | null>(null);
  /**
   * Revisión de una versión pendiente: siempre muestra portada y etiquetas aunque el lector
   * tenga activo el modo enfoque, sin recortar la portada ni ofrecer acciones de lectura.
   */
  readonly reviewMode = input(false);
  /** Lector público (enlace/invitación): sin enlaces que lleven al panel, que exige sesión. */
  readonly publicMode = input(false);

  readonly isDarkTheme = signal(false);
  /** Avance de lectura del artículo, de 0 a 1. */
  readonly readingProgress = signal(0);
  readonly readingPrefs = this.readingStore.preferences;
  readonly focusMode = computed(() => this.readingPrefs().modoEnfoque);
  readonly readingThemeActive = computed(() => isReadingThemeActive(this.readingPrefs()));
  readonly readingMinutes = computed(() =>
    this.activeContentView() === 'markdown' ? estimateReadingMinutes(this.blog().contenidoMd ?? '') : null,
  );

  constructor() {

    void this.users.ensureLoaded();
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

      const view = this.document.defaultView;
      if (view) {
        let frame = 0;
        const onScroll = () => {
          if (frame) return;
          frame = view.requestAnimationFrame(() => {
            frame = 0;
            this.updateProgress(view);
          });
        };
        // En el dashboard no hace scroll la ventana sino `mat-sidenav-content`; escuchar en fase
        // de captura sobre `document` recibe el scroll de cualquier contenedor.
        this.document.addEventListener('scroll', onScroll, { passive: true, capture: true });
        view.addEventListener('resize', onScroll, { passive: true });
        // Cuando el contenido termina de renderizarse cambia la altura del artículo.
        const resizeObserver =
          typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => onScroll());
        afterNextRender(() => {
          const element = this.articleRef()?.nativeElement;
          if (element) resizeObserver?.observe(element);
          onScroll();
        });
        this.destroyRef.onDestroy(() => {
          this.document.removeEventListener('scroll', onScroll, { capture: true });
          view.removeEventListener('resize', onScroll);
          resizeObserver?.disconnect();
          if (frame) view.cancelAnimationFrame(frame);
        });
      }
    }
  }

  private updateProgress(view: Window): void {
    const element = this.articleRef()?.nativeElement;
    if (!element) return;
    const scroller = this.findScrollContainer(element);
    // Área visible del contenedor que hace scroll (o de la ventana).
    const viewportTop = scroller ? scroller.getBoundingClientRect().top : 0;
    const viewportHeight = scroller ? scroller.clientHeight : view.innerHeight;
    const rect = element.getBoundingClientRect();
    const total = rect.height - viewportHeight;
    const progress = total <= 0 ? 1 : (viewportTop - rect.top) / total;
    this.readingProgress.set(Math.min(1, Math.max(0, progress)));
  }

  /** Solo se guarda cuando se encontró; si aún no hay scroll se vuelve a buscar. */
  private scrollContainer: HTMLElement | null = null;

  private findScrollContainer(element: HTMLElement): HTMLElement | null {
    if (this.scrollContainer?.isConnected) return this.scrollContainer;
    const view = this.document.defaultView;
    let current = element.parentElement;
    while (current && current !== this.document.body && current !== this.document.documentElement) {
      const overflowY = view?.getComputedStyle(current).overflowY ?? '';
      if (/(auto|scroll|overlay)/.test(overflowY) && current.scrollHeight > current.clientHeight) {
        this.scrollContainer = current;
        return current;
      }
      current = current.parentElement;
    }
    return null;
  }

  readonly headerStyle = computed(() => this.template()?.headerStyle ?? 'tarjeta');
  readonly headerVisibility = computed(() => this.template()?.encabezado ?? DEFAULT_HEADER_VISIBILITY);
  readonly mostrarIndice = computed(() => !this.focusMode() && (this.template()?.mostrarIndice ?? true));
  readonly tocPosition = computed(() => this.template()?.tocPosition ?? 'lateral');
  readonly estadoStyle = computed(() => this.template()?.estadoStyle ?? 'tarjeta');
  /** Control de cambios: si la plantilla lo muestra y el documento tiene versiones publicadas. */
  readonly changeLog = computed(() =>
    this.headerVisibility().controlCambios !== false ? (this.blog().controlCambios ?? []) : [],
  );
  readonly showEstado = computed(() => this.headerVisibility().estado && this.blog().categoria !== 'BLOG');
  readonly aprobacionLabel = computed(() => blogApprovalLabel(this.blog()));
  readonly aprobacionColor = computed(() => blogApprovalColor(this.blog()));

  readonly templateStyleVars = computed(() => {
    const template = this.template();
    if (!template) return {};
    return blogTemplateStyleVars(template, this.isDarkTheme() ? 'oscuro' : 'claro');
  });

  /** Plantilla + preferencias de lectura del usuario (estas últimas ganan). */
  readonly articleStyleVars = computed(() => ({
    ...this.templateStyleVars(),
    ...readingStyleVars(this.readingPrefs(), this.template()),
  }));

  /** Fuerza al visor a reintentar la carga: cambia el string de `src` sin tocar el archivo real. */
  private readonly pdfRetryNonce = signal(0);
  /** Con PDF adjunto: se muestra en vez del Markdown renderizado. */
  readonly contenidoPdfUrl = computed(() => {
    const url = this.blog().contenidoPdfUrl;
    if (!url) return url;
    const nonce = this.pdfRetryNonce();
    return nonce ? `${url}${url.includes('?') ? '&' : '?'}retry=${nonce}` : url;
  });
  readonly safePdfUrl = computed(() => {
    const url = this.contenidoPdfUrl();
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });
  /** Qué botones/paneles del visor de PDF deja ver la plantilla (imprimir, copiar, índice…). */
  readonly pdfViewerSettings = computed(() => this.template()?.pdfViewer ?? DEFAULT_PDF_VIEWER);

  readonly hasPdfContent = computed(() => !!this.contenidoPdfUrl());
  readonly hasMarkdownContent = computed(() => !!this.blog().contenidoMd?.trim());
  /** Con Markdown y PDF a la vez se puede cambiar de pestaña; con solo uno, no hace falta. */
  readonly showContentToggle = computed(() => this.hasPdfContent() && this.hasMarkdownContent());
  private readonly contentViewOverride = signal<{ id: number; view: PdfContentPriority } | null>(null);
  /** Qué se muestra: la pestaña elegida por quien lee, o si no eligió, la de la plantilla. */
  readonly activeContentView = computed<PdfContentPriority>(() => {
    if (!this.hasPdfContent()) return 'markdown';
    if (!this.hasMarkdownContent()) return 'pdf';
    const override = this.contentViewOverride();
    return override?.id === this.blog().id ? override.view : this.pdfViewerSettings().contenidoInicial;
  });

  setContentView(view: PdfContentPriority): void {
    this.contentViewOverride.set({ id: this.blog().id, view });
  }
  /** El autor siempre puede; cualquier otro necesita el permiso correspondiente además del toggle de la plantilla. */
  private readonly isPdfOwner = computed(() => isBlogAuthor(this.blog(), this.auth.user()?.id));
  /** La plantilla lo permite y además el usuario es autor o tiene `blogs.pdf.descargar`. */
  readonly canDownloadPdf = computed(
    () =>
      this.pdfViewerSettings().permitirDescargar &&
      (this.isPdfOwner() || this.auth.hasPermission(BLOG_PERMISSIONS.pdfDescargar)),
  );
  /** La plantilla lo permite y además el usuario es autor o tiene `blogs.pdf.imprimir`. */
  readonly canPrintPdf = computed(
    () =>
      this.pdfViewerSettings().permitirImprimir &&
      (this.isPdfOwner() || this.auth.hasPermission(BLOG_PERMISSIONS.pdfImprimir)),
  );
  /** Lo que se le pasa al diálogo de pantalla completa: mismos toggles, pero ya con los permisos aplicados. */
  readonly dialogPdfViewerSettings = computed(() => ({
    ...this.pdfViewerSettings(),
    permitirDescargar: this.canDownloadPdf(),
    permitirImprimir: this.canPrintPdf(),
  }));
  readonly downloadingPdf = signal(false);

  downloadPdf(): void {
    if (this.downloadingPdf()) return;
    this.downloadingPdf.set(true);
    this.blogsApi.downloadPdf(this.blog().id).subscribe({
      next: (blob) => {
        this.downloadingPdf.set(false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.blog().titulo || 'documento'}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.downloadingPdf.set(false);
        this.toast.error('No se pudo descargar el PDF.');
      },
    });
  }

  /** Progreso de carga del visor de PDF: sin esto, un PDF que tarda o falla se ve igual que uno en blanco. */
  readonly pdfLoadState = signal<'loading' | 'loaded' | 'error'>('loading');
  readonly pdfLoadPercent = signal(0);
  onPdfLoadingStarts(): void {
    this.pdfLoadState.set('loading');
    this.pdfLoadPercent.set(0);
  }
  onPdfProgress(percent: number): void {
    this.pdfLoadPercent.set(percent);
  }
  onPdfLoaded(): void {
    this.pdfLoadState.set('loaded');
  }
  onPdfLoadingFailed(): void {
    this.pdfLoadState.set('error');
  }
  retryPdf(): void {
    this.pdfLoadState.set('loading');
    this.pdfLoadPercent.set(0);
    this.pdfRetryNonce.update((n) => n + 1);
  }

  openPdfFullscreen(): void {
    const url = this.contenidoPdfUrl();
    if (!url) return;
    this.dialog.open(PdfViewerDialog, {
      data: {
        pdfUrl: url,
        fileName: `${this.blog().titulo || 'documento'}.pdf`,
        blogId: this.blog().id,
        viewerSettings: this.dialogPdfViewerSettings(),
      },
      panelClass: 'full-screen-pdf-dialog',
      maxWidth: '100vw',
      width: '100vw',
      height: '100vh',
    });
  }

  /** `POST /blogs/{id}/acuse`: solo aplica a CIRCULARES ya publicadas, y solo con sesión. */
  readonly showAcuse = computed(
    () =>
      !this.reviewMode() &&
      this.blog().categoria === 'CIRCULARES' &&
      this.blog().estado === 'PUBLICADO' &&
      this.auth.isAuthenticated(),
  );
  readonly acuseSaving = signal(false);
  readonly acuseDone = signal(false);
  readonly acuseError = signal<string | null>(null);

  registerAcuse(): void {
    if (this.acuseSaving() || this.acuseDone()) return;
    this.acuseSaving.set(true);
    this.acuseError.set(null);
    this.blogsApi
      .registerAcuse(this.blog().id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.acuseSaving.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.acuseError.set(response.message || 'No se pudo registrar el acuse.');
            return;
          }
          this.acuseDone.set(true);
          this.toast.success('Marcaste esta circular como enterado.');
        },
        error: () => this.acuseError.set('No se pudo registrar el acuse. Inténtalo nuevamente.'),
      });
  }
}
