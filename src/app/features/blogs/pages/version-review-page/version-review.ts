import { DatePipe, isPlatformBrowser } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NavigationHistoryService } from '@core/services/navigation-history.service';
import { AppBadgeComponent, AppButtonComponent, ToastService } from '@shared/ui';
import { catchError, finalize, forkJoin, map, type Observable, of, switchMap } from 'rxjs';
import { AuthStore } from '@core/store/auth.store';
import type { BlogTemplate } from '../../models/blog-template.models';
import type { Blog, BlogApiResponse, BlogVersion, BlogVersionReviewer } from '../../models/blog.models';
import {
  blogCategoryLabel,
  blogDestinationSummary,
  blogFromVersion,
} from '../../models/blog.models';
import {
  hasUserValidated,
  isVersionPending,
  isVersionValidated,
  pendingReviewers,
  reviewerProgress,
  validatedReviewers,
  versionStateColor,
  versionDisplayName,
  versionStateLabel,
  withUserValidation,
} from '../../models/version-review.utils';
import { BlogsApi } from '../../services/blogs.api';
import { BlogTemplatesApi } from '../../services/blog-templates.api';
import { BlogArticleComponent } from '../../components/blog-article/blog-article';
import { UserDirectoryService } from '@core/services/user-directory.service';
import { getErrorMessage } from '@core/utils/http-error.utils';

@Component({
  selector: 'app-version-review',
  imports: [DatePipe, RouterLink, AppBadgeComponent, AppButtonComponent, BlogArticleComponent],
  templateUrl: './version-review.html',
  styleUrl: './version-review.scss',
})
export class VersionReviewPage {
  private readonly route = inject(ActivatedRoute);
  /** Nombres de usuario a partir de su ID (revisores, vistas, acuses, autor). */
  readonly users = inject(UserDirectoryService);
  private readonly router = inject(Router);
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly blogsApi = inject(BlogsApi);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly templatesApi = inject(BlogTemplatesApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly endMarker = viewChild<ElementRef<HTMLElement>>('endMarker');
  private observer: IntersectionObserver | null = null;

  readonly document = signal<Blog | null>(null);
  readonly version = signal<BlogVersion | null>(null);
  readonly loading = signal(true);
  readonly validating = signal(false);
  readonly errorMessage = signal('');
  readonly actionError = signal('');
  /** El revisor debe llegar al final del contenido antes de poder validar. */
  readonly reachedEnd = signal(false);
  /** Ruta absoluta de la cola de pendientes (funciona en cualquier prefijo del dashboard). */
  goBack(): void {
    this.navigationHistory.back(this.backLink());
  }

  readonly backLink = computed(() => {
    const path = this.router.url.split(/[?#]/)[0];
    const index = path.indexOf('/pendientes-validacion');
    return index >= 0 ? path.slice(0, index) + '/pendientes-validacion' : '/';
  });

  readonly template = signal<BlogTemplate | null>(null);
  /** El documento tiene plantilla, pero no se pudo cargar (borrada o sin permiso). */
  readonly templateUnavailable = computed(
    () => !!this.document()?.plantillaId && this.template() === null,
  );
  /** El documento con el contenido de la versión pendiente, listo para pintarse con su plantilla. */
  readonly article = computed(() => {
    const document = this.document();
    const version = this.version();
    return document && version ? blogFromVersion(document, version) : null;
  });

  readonly currentUserId = computed(() => this.auth.user()?.id ?? null);
  readonly alreadyValidated = computed(() => {
    const version = this.version();
    return !!version && hasUserValidated(version, this.currentUserId());
  });
  readonly isAssignedReviewer = computed(() => {
    const userId = this.currentUserId();
    return userId !== null && !!this.version()?.revisores.some((reviewer) => reviewer.usuarioId === userId);
  });
  readonly canValidate = computed(() => {
    const version = this.version();
    return !!version && isVersionPending(version) && this.isAssignedReviewer() && !this.alreadyValidated();
  });

  readonly stateLabel = versionStateLabel;
  readonly versionName = versionDisplayName;
  readonly stateColor = versionStateColor;
  readonly progress = reviewerProgress;
  readonly validated = validatedReviewers;
  readonly pending = pendingReviewers;

  constructor() {

    void this.users.ensureLoaded();
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const blogId = Number(params.get('blogId'));
      const versionId = Number(params.get('versionId'));
      if (!Number.isSafeInteger(blogId) || blogId <= 0 || !Number.isSafeInteger(versionId) || versionId <= 0) {
        this.loading.set(false);
        this.errorMessage.set('La dirección de la versión no es válida.');
        return;
      }
      this.load(blogId, versionId);
    });

    // Observa el marcador del final del documento cuando ya está en pantalla.
    effect(() => {
      const marker = this.endMarker();
      this.observer?.disconnect();
      if (!marker || !this.isBrowser) return;
      if (typeof IntersectionObserver === 'undefined') {
        this.reachedEnd.set(true);
        return;
      }
      this.observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.reachedEnd.set(true);
          this.observer?.disconnect();
        }
      });
      this.observer.observe(marker.nativeElement);
    });

    this.destroyRef.onDestroy(() => this.observer?.disconnect());
  }

  load(blogId: number, versionId: number): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.reachedEnd.set(false);
    forkJoin({
      document: this.blogsApi.getById(blogId),
      version: this.blogsApi.getVersion(blogId, versionId),
    })
      .pipe(
        // La plantilla se espera para no pintar primero el documento con el estilo por defecto.
        switchMap((result) =>
          this.loadTemplate(result.document.data?.plantillaId ?? null).pipe(
            map((template) => ({ ...result, template })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ document, version, template }) => {
          if (!document.success || !document.data || !version.success || !version.data) {
            this.errorMessage.set(
              document.message || version.message || 'No se pudo cargar el documento y la versión.',
            );
            return;
          }
          this.template.set(template);
          this.document.set(document.data);
          this.version.set(version.data);
        },
        error: (error: unknown) =>
          this.errorMessage.set(
            getErrorMessage(error, 'No se pudo cargar el documento. Inténtalo nuevamente.'),
          ),
      });
  }

  /** La plantilla es solo visual: si falla, la revisión continúa con el estilo por defecto. */
  private loadTemplate(plantillaId: string | null): Observable<BlogTemplate | null> {
    if (!plantillaId) return of(null);
    return this.templatesApi.getById(plantillaId).pipe(
      map((response) => (response.success ? response.data : null)),
      catchError(() => of(null)),
    );
  }

  validate(): void {
    const document = this.document();
    const version = this.version();
    if (!document || !version || !this.canValidate() || !this.reachedEnd() || this.validating()) return;

    this.validating.set(true);
    this.actionError.set('');
    this.blogsApi
      .validateVersion(document.id, version.id)
      .pipe(
        // Si la respuesta no trae revisores, se vuelve a consultar la versión.
        switchMap((response) => {
          if (!response.success || (response.data && response.data.revisores.length > 0)) {
            return of(response);
          }
          return this.blogsApi.getVersion(document.id, version.id).pipe(
            map((refreshed): BlogApiResponse<BlogVersion> =>
              refreshed.success && refreshed.data ? { ...response, data: refreshed.data } : response,
            ),
            catchError(() => of(response)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.validating.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.actionError.set(response.message || 'No se pudo validar el documento.');
            return;
          }
          const updated = withUserValidation(response.data ?? version, this.currentUserId());
          this.version.set(updated);
          this.toast.success(
            isVersionValidated(updated)
              ? 'Todos los revisores aprobaron esta versión. Ya puede publicarse.'
              : 'Tu validación quedó registrada; falta la aprobación de otros revisores.',
          );
        },
        error: (error: unknown) =>
          this.actionError.set(
            getErrorMessage(error, 'No se pudo validar el documento. Inténtalo nuevamente.'),
          ),
      });
  }

  scrollToEnd(): void {
    this.endMarker()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  categoryLabel(document: Blog): string {
    return blogCategoryLabel(document.categoria);
  }

  destinationSummary(document: Blog): string {
    return blogDestinationSummary(document);
  }

  reviewerLabel(reviewer: BlogVersionReviewer): string {
    const name = this.users.name(reviewer.usuarioId);
    return reviewer.usuarioId === this.currentUserId() ? `Tú (${name})` : name;
  }
}
