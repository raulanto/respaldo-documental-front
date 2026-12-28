import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink, UrlTree } from '@angular/router';
import { NavigationHistoryService } from '@core/services/navigation-history.service';
import { AuthStore } from '@core/store/auth.store';
import { AppButtonComponent, AppCardComponent, AppPageHeaderComponent } from '@shared/ui';
import { BlogArticleComponent } from '../../components/blog-article/blog-article';
import type { Blog, BlogVersion } from '../../models/blog.models';
import type { BlogTemplate } from '../../models/blog-template.models';
import { versionStateColor, versionStateLabel } from '../../models/version-review.utils';
import { BLOG_PERMISSIONS } from '../../models/blog-permissions';
import { BlogsApi } from '../../services/blogs.api';
import { BlogTemplatesApi } from '../../services/blog-templates.api';

@Component({
  selector: 'app-blog-reader',
  imports: [BlogArticleComponent, RouterLink, AppButtonComponent, AppCardComponent, AppPageHeaderComponent],
  templateUrl: './blog-reader.html',
  styleUrl: './blog-reader.scss',
})
export class BlogReaderPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly blogsApi = inject(BlogsApi);
  private readonly templatesApi = inject(BlogTemplatesApi);
  private readonly auth = inject(AuthStore);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);

  readonly blog = signal<Blog | null>(null);
  readonly loading = signal(true);
  readonly errorMessage = signal('');
  readonly versions = signal<BlogVersion[]>([]);
  readonly template = signal<BlogTemplate | null>(null);

  readonly blogBasePath = computed(() =>
    this.router.url.startsWith('/dashboard') ? '/dashboard/blogs' : '/blogs',
  );
  readonly returnLink = signal<UrlTree | string>(this.blogBasePath());
  readonly canEdit = computed(() => this.auth.hasPermission(BLOG_PERMISSIONS.edit));
  readonly latestVersion = computed(() => this.versions()[0] ?? null);
  readonly stateLabel = versionStateLabel;
  readonly stateColor = versionStateColor;

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.returnLink.set(this.getReturnLink(params.get('returnUrl')));
    });
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug');
      if (!slug) {
        this.showNotFound();
        return;
      }
      this.loadBlog(slug);
    });
  }

  private loadBlog(slug: string): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.blog.set(null);
    this.versions.set([]);
    this.template.set(null);

    this.blogsApi
      .readBySlug(slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.loading.set(false);
          if (!response.success || !response.data) {
            this.tryFallbackById(slug);
            return;
          }
          this.blog.set(response.data);
          this.setMetadata(response.data.titulo, response.data.descripcion);
          this.loadVersionsIfApplicable(response.data);
          this.loadTemplateIfApplicable(response.data);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && [401, 403].includes(error.status)) {
            this.loading.set(false);
            void this.router.navigate(['/auth/login'], {
              queryParams: { returnUrl: this.router.url },
            });
            return;
          }
          this.tryFallbackById(slug);
        },
      });
  }

  private tryFallbackById(slug: string): void {
    const id = Number(slug);
    if (Number.isSafeInteger(id) && id > 0 && this.auth.isAuthenticated()) {
      this.blogsApi
        .getById(id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (byIdRes) => {
            this.loading.set(false);
            if (byIdRes.success && byIdRes.data) {
              this.blog.set(byIdRes.data);
              this.setMetadata(byIdRes.data.titulo, byIdRes.data.descripcion);
              this.loadVersionsIfApplicable(byIdRes.data);
              this.loadTemplateIfApplicable(byIdRes.data);
            } else {
              this.showNotFound();
            }
          },
          error: () => {
            this.loading.set(false);
            this.showNotFound();
          },
        });
      return;
    }
    this.loading.set(false);
    this.showNotFound();
  }

  /**
   * El historial de versiones requiere ser autor, revisor asignado o tener
   * `documentos.aprobar`/`blogs.ver-todos`; un lector sin ese acceso recibe 401/403
   * y el panel de versión simplemente no se muestra (no es un error de la página).
   */
  private loadVersionsIfApplicable(blog: Blog): void {
    if (blog.categoria === 'BLOG') return;
    this.blogsApi
      .listVersions(blog.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) return;
          this.versions.set([...response.data].sort((left, right) => right.numero - left.numero));
        },
        error: () => undefined,
      });
  }

  /**
   * La plantilla es puramente visual; si ya no existe (se borró) o falla la
   * carga, el blog simplemente se ve con el estilo por defecto.
   */
  private loadTemplateIfApplicable(blog: Blog): void {
    if (!blog.plantillaId) return;
    this.templatesApi
      .getById(blog.plantillaId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) this.template.set(response.data);
        },
        error: () => undefined,
      });
  }

  private showNotFound(): void {
    this.errorMessage.set('No se encontró el blog solicitado.');
    this.title.setTitle('Blog no encontrado');
    this.meta.updateTag({ name: 'description', content: 'No se encontró el blog solicitado.' });
  }

  /** Regresa a la página de origen; si se abrió directo, a la lista indicada en `returnUrl`. */
  goBack(): void {
    this.navigationHistory.back(this.returnLink());
  }

  private getReturnLink(value: string | null): UrlTree | string {
    if (!value) return this.blogBasePath();

    const path = value.split(/[?#]/, 1)[0];
    const isDashboardList =
      /^\/dashboard\/(?:circulares\/(?:recientes|todos)|manuales\/(?:recientes|todos)|procedimientos\/(?:recientes|todos)|politicas\/(?:recientes|todos)|codigos\/(?:recientes|todos)|reglamentos\/(?:recientes|todos)|lineamientos\/(?:recientes|todos)|guias\/(?:recientes|todos)|planes\/(?:recientes|todos)|programas\/(?:recientes|todos)|formatos\/(?:recientes|todos)|revision\/(?:aprobados|rechazados))$/.test(
        path,
      );
    if (path !== '/blogs' && path !== '/dashboard/blogs' && !isDashboardList) {
      return this.blogBasePath();
    }

    return this.router.parseUrl(value);
  }

  private setMetadata(title: string, description: string | null): void {
    this.title.setTitle(`${title} | Blogs`);
    this.meta.updateTag({
      name: 'description',
      content: description || 'Artículo publicado en Blogs.',
    });
  }
}
