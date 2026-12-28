import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AppBadgeComponent, AppButtonComponent, AppCardComponent } from '@shared/ui';
import {
    catchError,
    concatMap,
    finalize,
    from,
    map,
    mergeMap,
    of,
    Subject,
    switchMap,
    toArray,
    throwError,
} from 'rxjs';
import type { Observable } from 'rxjs';
import type { BlogApiResponse, BlogSummary } from '../../models/blog.models';
import { blogCategoryLabel } from '../../models/blog.models';
import { BlogsApi } from '../../services/blogs.api';
import { getErrorMessage } from '@core/utils/http-error.utils';

type ReviewStatus = 'approved' | 'rejected';
type ReviewLoadResult =
    { status: ReviewStatus; documents: BlogSummary[] } | { status: ReviewStatus; error: unknown };

function getReviewStatus(value: unknown): ReviewStatus {
    if (value === 'approved' || value === 'rejected') return value;
    throw new Error('La vista de revisión tiene un estado no válido.');
}

@Component({
    selector: 'app-review-status',
    imports: [DatePipe, RouterLink, AppBadgeComponent, AppButtonComponent, AppCardComponent],
    templateUrl: './review-status.html',
    styleUrl: './review-status.scss',
})
export class ReviewStatusPage {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly blogsApi = inject(BlogsApi);
    private readonly destroyRef = inject(DestroyRef);
    private readonly loadRequests = new Subject<ReviewStatus>();

    readonly status = signal<ReviewStatus>(
        getReviewStatus(this.route.snapshot.data['approvalStatus']),
    );
    readonly heading = computed(() =>
        this.status() === 'approved' ? 'Documentos aprobados' : 'Documentos rechazados',
    );
    readonly badgeColor = computed(() => (this.status() === 'approved' ? 'success' : 'error'));
    readonly documents = signal<BlogSummary[]>([]);
    readonly loading = signal(false);
    readonly errorMessage = signal('');

    constructor() {
        this.loadRequests
            .pipe(
                switchMap((status) => {
                    this.loading.set(true);
                    this.errorMessage.set('');
                    return this.listAllDocuments().pipe(
                        map((documents): ReviewLoadResult => ({
                            status,
                            documents: documents.filter((document) =>
                                this.matchesStatus(document, status),
                            ),
                        })),
                        catchError((error: unknown) => of<ReviewLoadResult>({ status, error })),
                        finalize(() => this.loading.set(false)),
                    );
                }),
                takeUntilDestroyed(this.destroyRef),
            )
            .subscribe((result) => {
                if (result.status !== this.status()) return;
                if ('error' in result) {
                    this.documents.set([]);
                    this.errorMessage.set(getErrorMessage(result.error, 'No se pudieron cargar los documentos. Inténtalo nuevamente.'));
                    return;
                }
                this.documents.set(result.documents);
            });

        this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
            const status = getReviewStatus(data['approvalStatus']);
            this.status.set(status);
            this.loadRequests.next(status);
        });
    }

    refresh(): void {
        this.loadRequests.next(this.status());
    }

    get currentListUrl(): string {
        return this.router.url;
    }

    categoryLabel(document: BlogSummary): string {
        return blogCategoryLabel(document.categoria);
    }

    approvalLabel(): string {
        return this.status() === 'approved' ? 'Aprobado' : 'Rechazado';
    }

    private listAllDocuments(): Observable<BlogSummary[]> {
        const pageSize = 100;
        return this.blogsApi.list({ page: 1, pageSize }).pipe(
            switchMap((firstPage) => {
                this.assertListResponse(firstPage);
                const totalPages = firstPage.pagination.totalPages;
                if (!Number.isSafeInteger(totalPages) || totalPages < 1) {
                    return throwError(
                        () =>
                            new Error(
                                'El servidor no informó una paginación válida para los documentos.',
                            ),
                    );
                }
                if (totalPages === 1) return of([firstPage]);

                return from(Array.from({ length: totalPages - 1 }, (_, index) => index + 2)).pipe(
                    mergeMap((page) => this.blogsApi.list({ page, pageSize }), 4),
                    toArray(),
                    map((remainingPages) => [firstPage, ...remainingPages]),
                );
            }),
            map((pages) => {
                const documents: BlogSummary[] = [];
                for (const page of pages) {
                    this.assertListResponse(page);
                    documents.push(...page.data);
                }
                return documents;
            }),
        );
    }

    private assertListResponse(
        response: BlogApiResponse<BlogSummary[]>,
    ): asserts response is BlogApiResponse<BlogSummary[]> & {
        data: BlogSummary[];
        pagination: NonNullable<BlogApiResponse<BlogSummary[]>['pagination']>;
    } {
        if (!response.success || !Array.isArray(response.data)) {
            throw new Error(response.message || 'No se pudo cargar la lista de documentos.');
        }
        if (!response.pagination) {
            throw new Error(
                'El servidor no informó la paginación; no se puede completar la lista.',
            );
        }
    }

    private matchesStatus(document: BlogSummary, status: ReviewStatus): boolean {
        if (document.categoria === 'BLOG') return false;
        const approval = (document.estadoAprobacion ?? '').trim().toLocaleUpperCase('es-MX');
        if (status === 'rejected') return approval.includes('RECHAZ');
        return ['APROBADO', 'APROBADA', 'VALIDADO', 'VALIDADA'].includes(approval);
    }
}
