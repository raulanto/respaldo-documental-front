import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { interval } from 'rxjs';
import { BlogArticleComponent } from '../../components/blog-article/blog-article';
import { BlogCodeGateComponent } from '../../components/code-gate/code-gate';
import type { Blog } from '../../models/blog.models';
import type { BlogTemplate } from '../../models/blog-template.models';
import { BlogsApi } from '../../services/blogs.api';
import { BlogTemplatesApi } from '../../services/blog-templates.api';

/** `link`: `/blog/compartido/:token`. `invitation`: `/blog/invitacion/:token`. Ambos pueden pedir código. */
export type SharedReaderMode = 'link' | 'invitation';

function getRetryAfterSeconds(error: HttpErrorResponse): number {
  const retryAfter = error.headers.get('Retry-After');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);

    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt) && retryAt > Date.now()) {
      return Math.ceil((retryAt - Date.now()) / 1000);
    }
  }
  return 30;
}

/**
 * Lector público por token: no requiere sesión ni pasa por el panel. Se muestra dentro de
 * `PublicReaderLayout`.
 */
@Component({
  selector: 'app-blog-shared-reader',
  imports: [BlogArticleComponent, BlogCodeGateComponent],
  templateUrl: './blog-shared-reader.html',
  styleUrl: './blog-shared-reader.scss',
})
export class BlogSharedReaderPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly blogsApi = inject(BlogsApi);
  private readonly templatesApi = inject(BlogTemplatesApi);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);

  readonly mode: SharedReaderMode =
    this.route.snapshot.data['mode'] === 'invitation' ? 'invitation' : 'link';
  readonly blog = signal<Blog | null>(null);
  readonly template = signal<BlogTemplate | null>(null);
  readonly loading = signal(false);
  readonly needsCode = signal(false);
  readonly notFound = signal(false);
  readonly notPublished = signal(false);
  /** La invitación alcanzó su máximo de lecturas (410). */
  readonly exhausted = signal(false);
  readonly codeError = signal<string | null>(null);
  readonly cooldownUntil = signal(0);
  readonly currentTime = signal(Date.now());
  readonly waitingSeconds = computed(() =>
    Math.max(0, Math.ceil((this.cooldownUntil() - this.currentTime()) / 1000)),
  );
  readonly invalidTitle =
    this.mode === 'invitation' ? 'Invitación no válida o expirada' : 'Enlace no válido o expirado';
  readonly invalidMessage =
    this.mode === 'invitation'
      ? 'La invitación fue revocada, venció o no existe. Pide a quien te la envió que te comparta una nueva.'
      : 'No se pudo abrir el contenido compartido.';
  private token = '';
  private hasSubmittedCode = false;

  constructor() {
    interval(1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.currentTime.set(Date.now()));
  }

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    if (!this.token) {
      this.showNotFound();
      return;
    }
    this.loadBlog();
  }

  submitCode(code: string): void {
    if (this.waitingSeconds() > 0) return;
    this.hasSubmittedCode = true;
    this.loadBlog(code);
  }

  private loadBlog(code?: string): void {
    this.loading.set(true);
    this.blog.set(null);
    this.template.set(null);
    this.notFound.set(false);
    this.notPublished.set(false);
    this.exhausted.set(false);
    this.codeError.set(null);
    const request =
      this.mode === 'invitation'
        ? this.blogsApi.readInvitation(this.token, code)
        : this.blogsApi.readShared(this.token, code);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (!response.success || !response.data) {
          this.showNotFound();
          return;
        }
        this.needsCode.set(false);
        this.blog.set(response.data);
        this.title.setTitle(`${response.data.titulo} | Documento compartido`);
        this.meta.updateTag({
          name: 'description',
          content: response.data.descripcion || 'Documento compartido.',
        });
        this.loadTemplateIfApplicable(response.data);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.handleReadError(error);
      },
    });
  }

  private handleReadError(error: unknown): void {
    if (!(error instanceof HttpErrorResponse)) {
      this.codeError.set('No se pudo cargar el contenido. Inténtalo nuevamente.');
      return;
    }

    if (error.status === 403) {
      this.needsCode.set(true);
      this.codeError.set(
        this.hasSubmittedCode ? 'El código no es válido. Inténtalo de nuevo.' : null,
      );
      return;
    }
    if (error.status === 410) {
      this.needsCode.set(false);
      this.exhausted.set(true);
      this.title.setTitle('Lecturas agotadas');
      return;
    }
    if (error.status === 409) {
      this.notPublished.set(true);
      this.title.setTitle('Contenido aún no publicado');
      return;
    }
    if (error.status === 404) {
      this.showNotFound();
      return;
    }
    if (error.status === 429) {
      const seconds = getRetryAfterSeconds(error);
      this.cooldownUntil.set(Date.now() + seconds * 1000);
      this.currentTime.set(Date.now());
      this.needsCode.set(true);
      this.codeError.set(
        `Se alcanzó el límite de intentos. Vuelve a intentarlo en ${seconds} segundos.`,
      );
      return;
    }

    this.codeError.set('No se pudo cargar el contenido. Inténtalo nuevamente.');
  }

  /** `GET /blogs/plantillas/{id}` es público; si falla, el contenido se ve con el estilo por defecto. */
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
    this.loading.set(false);
    this.needsCode.set(false);
    this.notFound.set(true);
    this.title.setTitle(this.invalidTitle);
    this.meta.updateTag({ name: 'description', content: this.invalidTitle });
  }
}
