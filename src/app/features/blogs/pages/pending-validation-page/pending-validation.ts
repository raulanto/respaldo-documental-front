import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AppBadgeComponent, AppButtonComponent } from '@shared/ui';
import { finalize, of, switchMap } from 'rxjs';
import { AuthStore } from '@core/store/auth.store';
import type { PendingBlogVersion } from '../../models/blog.models';
import {
  hasUserValidated,
  reviewerProgress,
  versionStateColor,
  versionDisplayName,
  versionStateLabel,
} from '../../models/version-review.utils';
import { BlogsApi } from '../../services/blogs.api';

@Component({
  selector: 'app-pending-validation',
  imports: [RouterLink, AppBadgeComponent, AppButtonComponent],
  templateUrl: './pending-validation.html',
  styleUrl: './pending-validation.scss',
})
export class PendingValidationPage {
  private readonly blogsApi = inject(BlogsApi);
  private readonly auth = inject(AuthStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly versions = signal<PendingBlogVersion[]>([]);
  readonly loading = signal(false);
  readonly page = signal(1);
  readonly totalPages = signal(1);
  readonly errorMessage = signal('');
  readonly currentUserId = computed(() => this.auth.user()?.id ?? null);

  readonly stateLabel = versionStateLabel;
  readonly versionName = versionDisplayName;
  readonly stateColor = versionStateColor;
  readonly reviewerProgress = reviewerProgress;

  constructor() {
    this.loadQueue();
  }

  loadQueue(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    const requestPage = (page: number) =>
      this.blogsApi.listPendingValidationVersions({ page, pageSize: 20 });
    const requestedPage = this.page();
    requestPage(requestedPage)
      .pipe(
        switchMap((response) => {
          const lastPage = Math.max(response.pagination?.totalPages ?? 1, 1);
          if (requestedPage > lastPage) {
            this.page.set(lastPage);
            return requestPage(lastPage);
          }
          return of(response);
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.versions.set([]);
            this.errorMessage.set(response.message || 'No se pudo cargar la cola de validación.');
            return;
          }
          const totalPages = Math.max(response.pagination?.totalPages ?? 1, 1);
          this.totalPages.set(totalPages);
          this.versions.set(response.data);
          if (response.pagination) this.page.set(response.pagination.page);
        },
        error: () => {
          this.versions.set([]);
          this.errorMessage.set('No se pudo cargar la cola de validación. Inténtalo nuevamente.');
        },
      });
  }

  previousPage(): void {
    if (this.page() <= 1 || this.loading()) return;
    this.page.update((page) => page - 1);
    this.loadQueue();
  }

  nextPage(): void {
    if (this.page() >= this.totalPages() || this.loading()) return;
    this.page.update((page) => page + 1);
    this.loadQueue();
  }

  hasCurrentUserValidated(version: PendingBlogVersion): boolean {
    return hasUserValidated(version, this.currentUserId());
  }
}
