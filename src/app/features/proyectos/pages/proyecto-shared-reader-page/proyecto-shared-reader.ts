import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DomSanitizer, Meta, SafeHtml, Title } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { BlogCodeGateComponent } from '@/features/blogs/components/code-gate/code-gate';
import { blogCategoryLabel, isBlogCategory } from '@/features/blogs/models/blog.models';
import { ProyectosApi } from '../../services/proyectos.api';
import type { ProyectoRead } from '../../models/proyecto.models';

/** Lector público por token (`/proyecto/compartido/:token`): sin sesión, fuera del panel. */
@Component({
  selector: 'app-proyecto-shared-reader',
  imports: [BlogCodeGateComponent],
  templateUrl: './proyecto-shared-reader.html',
  styleUrl: './proyecto-shared-reader.scss',
})
export class ProyectoSharedReaderPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ProyectosApi);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);

  readonly proyecto = signal<ProyectoRead | null>(null);
  readonly loading = signal(false);
  readonly needsCode = signal(false);
  readonly notFound = signal(false);
  readonly codeError = signal<string | null>(null);
  private token = '';
  private hasSubmittedCode = false;
  /** `link`: `/proyecto/compartido/:token`. `invitation`: `/proyecto/invitacion/:token`. */
  private readonly isInvitation = this.route.snapshot.data['mode'] === 'invitation';

  readonly categoryLabel = (categoria: string) => (isBlogCategory(categoria) ? blogCategoryLabel(categoria) : categoria);

  ngOnInit(): void {
    this.token = this.route.snapshot.paramMap.get('token') ?? '';
    if (!this.token) {
      this.notFound.set(true);
      return;
    }
    this.load();
  }

  submitCode(code: string): void {
    this.hasSubmittedCode = true;
    this.load(code);
  }

  html(content: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(content);
  }

  private load(code?: string): void {
    this.loading.set(true);
    this.notFound.set(false);
    this.codeError.set(null);
    (this.isInvitation ? this.api.readInvitation(this.token, code) : this.api.readShared(this.token, code))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.loading.set(false);
          if (!response.success || !response.data) {
            this.showNotFound();
            return;
          }
          this.needsCode.set(false);
          this.proyecto.set(response.data);
          this.title.setTitle(`${response.data.nombre} | Proyecto compartido`);
          this.meta.updateTag({ name: 'description', content: response.data.descripcion || 'Proyecto compartido.' });
        },
        error: (error: unknown) => {
          this.loading.set(false);
          const status = (error as { status?: number }).status;
          if (status === 403) {
            this.needsCode.set(true);
            this.codeError.set(this.hasSubmittedCode ? 'El código no es válido. Inténtalo de nuevo.' : null);
            return;
          }
          this.showNotFound();
        },
      });
  }

  private showNotFound(): void {
    this.loading.set(false);
    this.needsCode.set(false);
    this.notFound.set(true);
    this.title.setTitle(this.isInvitation ? 'Invitación no válida o expirada' : 'Enlace no válido o expirado');
  }
}
