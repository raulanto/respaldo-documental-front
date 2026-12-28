import { DatePipe, isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, PLATFORM_ID, computed, inject, OnInit, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthStore } from '@core/store/auth.store';
import { getErrorMessage } from '@core/utils/http-error.utils';
import { readStorageOption, writeStorage } from '@core/utils/browser-storage.utils';
import {
    AppButtonToggleComponent,
    AppBadgeComponent,
    AppPageHeaderComponent,
    AppButtonComponent,
    AppInputComponent,
    AppSelectComponent,
    AppMenuComponent,
    AppMenuTriggerDirective,
    ConfirmService,
    ToastService,
} from '@shared/ui';
import type { MenuItem, SelectOption } from '@shared/ui';
import { AddToProjectDialogComponent } from '@/features/proyectos/components/add-to-project-dialog/add-to-project-dialog.component';
import { PROYECTO_PERMISSIONS } from '@/features/proyectos/models/proyecto-permissions';
import {
    catchError,
    debounceTime,
    distinctUntilChanged,
    finalize,
    map,
    Observable,
    of,
    Subject,
    switchMap,
} from 'rxjs';
import type {
    BlogApiResponse,
    BlogCategory,
    BlogListQuery,
    BlogPagination,
    BlogState,
    BlogSummary,
    BlogTag,
    BlogVisibility,
} from '../../models/blog.models';
import {
    BLOG_CATEGORY_CREATE_LABELS,
    blogApprovalColor,
    blogApprovalLabel,
    blogCategoryIcon,
    blogCategoryLabel,
    blogFollowsApprovalFlow,
    blogStateColor,
    blogStateLabel,
    blogVisibilityIcon,
    blogVisibilityLabel,
    isBlogAuthor,
} from '../../models/blog.models';
import { BLOG_PERMISSIONS } from '../../models/blog-permissions';
import { BlogsApi } from '../../services/blogs.api';
import { BlogListDataService } from '../../services/blog-list-data.service';
import { TagsApi } from '../../services/tags.api';
import { BlogShareDialogComponent } from '../../components/share-dialog/share-dialog';
import type { BlogShareDialogData } from '../../components/share-dialog/share-dialog';
import {
    BlogTemplateDialogComponent,
    type BlogTemplateDialogData,
} from '../../components/template-dialog/template-dialog';
import {
    BLOG_DETAILS_SHEET_TITLE_ID,
    BlogDetailsSheetComponent,
    availableBlogDetailsTabs,
} from '../../components/blog-details-sheet/blog-details-sheet';
import type {
    BlogDetailsSheetData,
    BlogDetailsTab,
} from '../../components/blog-details-sheet/blog-details-sheet';
import type {
    BlogListRequestResult,
    BlogListViewMode,
} from './blog-list.models';
import {
    BLOG_LIST_VIEW_MODES,
    BLOG_LIST_VIEW_MODE_STORAGE_PREFIX,
    blogListDestinationSummary,
    blogListSectionHeading,
    isBlogSummaryList,
    routeBlogCategory,
} from './blog-list.utils';

@Component({
    selector: 'app-blog-list',
    imports: [
        DatePipe,
        NgTemplateOutlet,
        FormsModule,
        ReactiveFormsModule,
        RouterLink,
        MatIconModule,
        MatProgressBarModule,
        AppBadgeComponent,
        AppButtonComponent,
        AppButtonToggleComponent,
        AppPageHeaderComponent,
        AppInputComponent,
        AppSelectComponent,
        AppMenuComponent,
        AppMenuTriggerDirective,
    ],
    templateUrl: './blog-list.html',
    styleUrl: './blog-list.scss',
})
export class BlogListPage implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly blogsApi = inject(BlogsApi);
    private readonly blogListData = inject(BlogListDataService);
    private readonly tagsApi = inject(TagsApi);
    private readonly auth = inject(AuthStore);
    private readonly dialog = inject(MatDialog);
    private readonly confirm = inject(ConfirmService);
    private readonly toast = inject(ToastService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    private readonly listRequests = new Subject<BlogListQuery>();
    private readonly pageSize = 12;

    readonly blogs = signal<BlogSummary[]>([]);
    readonly visitCounts = signal<Map<number, number>>(new Map());
    readonly tags = signal<BlogTag[]>([]);
    readonly pagination = signal<BlogPagination | null>(null);
    readonly page = signal(1);
    readonly loading = signal(true);
    readonly loadingTags = signal(false);
    readonly listError = signal('');
    readonly tagsError = signal('');
    readonly actionError = signal('');
    readonly pendingActionId = signal<number | null>(null);
    readonly category = signal<BlogCategory | null>(
        routeBlogCategory(this.route.snapshot.data['category']),
    );

    readonly viewModeOptions: SelectOption<BlogListViewMode>[] = [
        { value: 'tabla', label: 'Tabla', icon: 'table_rows' },
        { value: 'lista', label: 'Lista', icon: 'view_list' },
        { value: 'cuadricula', label: 'Cuadrícula', icon: 'grid_view' },
    ];
    readonly viewMode = signal<BlogListViewMode>(this.loadViewMode());
    readonly resultsLabel = computed(() => {
        const total = this.pagination()?.totalItems ?? this.blogs().length;
        return `${total} ${total === 1 ? 'resultado' : 'resultados'}`;
    });

    readonly searchControl = new FormControl('', { nonNullable: true });
    readonly tagControl = new FormControl('', { nonNullable: true });
    readonly stateControl = new FormControl<BlogState | ''>('', { nonNullable: true });
    /** Espejo del filtro de estado como signal, para marcar el chip activo. */
    readonly stateFilter = signal<BlogState | ''>('');
    readonly stateChipOptions: SelectOption<BlogState | ''>[] = [
        { value: '', label: 'Todos', icon: 'apps' },
        { value: 'BORRADOR', label: 'Borradores', icon: 'edit_note' },
        { value: 'PUBLICADO', label: 'Publicados', icon: 'task_alt' },
        { value: 'ARCHIVADO', label: 'Archivados', icon: 'inventory_2' },
    ];

    readonly canCreate = computed(() => this.auth.hasPermission(BLOG_PERMISSIONS.create));
    readonly canEdit = computed(() => this.auth.hasPermission(BLOG_PERMISSIONS.edit));
    readonly canShare = computed(() => this.auth.hasPermission(BLOG_PERMISSIONS.share));
    readonly canDelete = computed(() => this.auth.hasPermission(BLOG_PERMISSIONS.delete));
    readonly canPublish = computed(() => this.auth.hasPermission(BLOG_PERMISSIONS.publish));
    readonly canArchive = computed(
        () => this.auth.hasPermission(BLOG_PERMISSIONS.edit) || this.auth.hasPermission(BLOG_PERMISSIONS.archive),
    );
    readonly blogBasePath = this.router.url.startsWith('/dashboard/')
        ? '/dashboard/blogs'
        : '/blogs';
    get currentListUrl(): string {
        return this.router.url;
    }
    readonly sectionHeading = computed(() => {
        const category = this.category();
        return blogListSectionHeading(category);
    });
    readonly sectionDescription = computed(() =>
        this.category()
            ? 'Consulta el estado de validación, la visibilidad y los destinos de cada documento.'
            : 'Administra tus borradores, publicaciones y enlaces compartidos.',
    );
    /** Ícono de la sección, para el estado vacío. */
    readonly sectionIcon = computed(() => blogCategoryIcon(this.category()));

    private readonly searchValue = toSignal(this.searchControl.valueChanges, {
        initialValue: this.searchControl.value,
    });
    private readonly tagValue = toSignal(this.tagControl.valueChanges, {
        initialValue: this.tagControl.value,
    });
    /** Hay filtros aplicados: el vacío se debe a la búsqueda, no a que la sección esté vacía. */
    readonly hasActiveFilters = computed(
        () => this.stateFilter() !== '' || this.searchValue().trim() !== '' || this.tagValue() !== '',
    );
    /** Sección realmente sin documentos (no por filtros ni error): oculta el header y filtros
     *  para que crear el primer documento sea lo único que se pueda hacer. */
    readonly noDocsYet = computed(
        () =>
            !this.loading() &&
            !this.listError() &&
            this.blogs().length === 0 &&
            !this.hasActiveFilters(),
    );
    /** Filas de esqueleto mientras carga la primera página. */
    readonly skeletonItems = [0, 1, 2, 3, 4, 5];
    /** Con una sola página la paginación no aporta nada. */
    readonly showPagination = computed(() => this.canGoPrevious() || this.canGoNext());

    readonly emptyStateTitle = computed(() =>
        this.category()
            ? `No hay ${this.sectionHeading().toLocaleLowerCase('es-MX')} para mostrar`
            : 'No hay blogs para mostrar',
    );
    readonly emptyStateDescription = computed(() =>
        this.category()
            ? 'Prueba con otros filtros o crea el primer documento de esta sección.'
            : 'Prueba con otros filtros o crea tu primer blog.',
    );
    readonly createLabel = computed(() => {
        const category = this.category();
        return category
            ? BLOG_CATEGORY_CREATE_LABELS[category] ?? 'Crear contenido'
            : 'Crear blog';
    });
    readonly createRoute = computed(() => {
        const category = this.category();
        return category
            ? [this.blogBasePath, 'nuevo', category]
            : [this.blogBasePath, 'nuevo'];
    });
    readonly tagOptions = computed<SelectOption<string>[]>(() => [
        { value: '', label: 'Todas las etiquetas' },
        ...this.tags().map((tag) => ({ value: tag.nombre, label: tag.nombre })),
    ]);
    readonly canGoPrevious = computed(() => this.pagination()?.hasPreviousPage ?? this.page() > 1);
    readonly canGoNext = computed(() => this.pagination()?.hasNextPage ?? false);
    readonly paginationLabel = computed(() => {
        const pagination = this.pagination();
        const itemLabel = this.category()
            ? this.sectionHeading().toLocaleLowerCase('es-MX')
            : 'blogs';
        return pagination
            ? `Página ${pagination.page} de ${pagination.totalPages} · ${pagination.totalItems} ${itemLabel}`
            : `Página ${this.page()}`;
    });
    readonly missingPagination = computed(
        () => !this.loading() && !this.listError() && this.pagination() === null,
    );

    constructor() {
        this.listRequests
            .pipe(
                switchMap((query) => {
                    this.loading.set(true);
                    this.listError.set('');
                    const request = this.selectListRequest(query);
                    return request.pipe(
                        map((response): BlogListRequestResult => ({ kind: 'response', response })),
                        catchError((error: unknown) => of<BlogListRequestResult>({ kind: 'error', error })),
                        finalize(() => this.loading.set(false)),
                    );
                }),
                takeUntilDestroyed(this.destroyRef),
            )
            .subscribe((result) => {
                if (result.kind === 'error') {
                    this.blogs.set([]);
                    this.pagination.set(null);
                    this.listError.set(getErrorMessage(result.error, 'No se pudo cargar el contenido.'));
                    return;
                }

                const { response } = result;
                if (!response.success || !response.data) {
                    this.blogs.set([]);
                    this.pagination.set(null);
                    this.listError.set(response.message || 'No se pudo cargar el contenido.');
                    return;
                }

                if (!isBlogSummaryList(response.data)) {
                    this.blogs.set([]);
                    this.pagination.set(null);
                    this.listError.set(
                        'El servidor devolvió contenido o etiquetas con un formato no válido.',
                    );
                    return;
                }

                this.blogs.set(response.data);
                this.pagination.set(response.pagination);
                if (response.pagination) this.page.set(response.pagination.page);
                this.visitCounts.set(new Map());
                this.loadVisitCounts(response.data);
            });

        this.searchControl.valueChanges
            .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.resetAndLoad());

        this.stateControl.valueChanges
            .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.resetAndLoad());

        this.tagControl.valueChanges
            .pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
            .subscribe((tag) => {
                this.page.set(1);
                void this.router.navigate([], {
                    relativeTo: this.route,
                    queryParams: { etiqueta: tag || null },
                    queryParamsHandling: 'merge',
                    replaceUrl: true,
                });
                this.loadBlogs();
            });
    }

    setViewMode(mode: BlogListViewMode): void {
        if (!BLOG_LIST_VIEW_MODES.includes(mode)) return;
        this.viewMode.set(mode);
        if (this.isBrowser) writeStorage(this.viewModeStorageKey(), mode);
    }

    categoryIcon(blog: BlogSummary): string {
        return blogCategoryIcon(blog.categoria);
    }

    private viewModeStorageKey(): string {
        return `${BLOG_LIST_VIEW_MODE_STORAGE_PREFIX}${this.category() ?? 'BLOG'}`;
    }

    private loadViewMode(): BlogListViewMode {
        if (!this.isBrowser) return 'tabla';
        return readStorageOption(
            this.viewModeStorageKey(),
            BLOG_LIST_VIEW_MODES,
            'tabla',
        );
    }

    ngOnInit(): void {
        let firstQueryParamEmission = true;
        this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            const tag = params.get('etiqueta') ?? '';
            const changed = this.tagControl.value !== tag;
            if (changed) {
                this.tagControl.setValue(tag, { emitEvent: false });
                this.page.set(1);
            }
            if (firstQueryParamEmission || changed) {
                this.loadBlogs();
            }
            firstQueryParamEmission = false;
        });
        this.loadTags();
    }

    loadBlogs(): void {
        this.actionError.set('');
        const query: BlogListQuery = {
            page: this.page(),
            pageSize: this.pageSize,
            search: this.searchControl.value.trim() || undefined,
            etiqueta: this.tagControl.value || undefined,
            estado: this.stateControl.value || undefined,
            categoria: this.category() ?? undefined,
        };
        this.listRequests.next(query);
    }

    loadTags(): void {
        this.loadingTags.set(true);
        this.tagsError.set('');
        this.tagsApi
            .list()
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loadingTags.set(false)),
            )
            .subscribe({
                next: (response) => {
                    if (!response.success || !response.data) {
                        this.tagsError.set(response.message || 'No se pudieron cargar las etiquetas.');
                        return;
                    }
                    if (!Array.isArray(response.data)) {
                        this.tagsError.set(
                            'El servidor devolvió las etiquetas con un formato no válido. El filtro por etiqueta no está disponible.',
                        );
                        return;
                    }
                    this.tags.set(response.data);
                },
                error: (error: unknown) =>
                    this.tagsError.set(getErrorMessage(error, 'No se pudieron cargar las etiquetas.')),
            });
    }

    refresh(): void {
        this.loadBlogs();
    }

    setStateFilter(state: BlogState | ''): void {
        this.stateFilter.set(state);
        this.stateControl.setValue(state);
    }

    clearFilters(): void {
        this.stateFilter.set('');
        this.searchControl.setValue('', { emitEvent: false });
        this.tagControl.setValue('', { emitEvent: false });
        this.stateControl.setValue('', { emitEvent: false });
        this.page.set(1);
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { etiqueta: null },
            queryParamsHandling: 'merge',
            replaceUrl: true,
        });
        this.loadBlogs();
    }

    previousPage(): void {
        if (!this.canGoPrevious()) return;
        this.page.update((page) => Math.max(1, page - 1));
        this.loadBlogs();
    }

    nextPage(): void {
        if (!this.canGoNext()) return;
        this.page.update((page) => page + 1);
        this.loadBlogs();
    }

    readonly stateLabel = blogStateLabel;
    readonly stateColor = blogStateColor;
    readonly visibilityLabel = blogVisibilityLabel;
    readonly visibilityIcon = blogVisibilityIcon;

    categoryLabel(blog: BlogSummary): string {
        return blogCategoryLabel(blog.categoria);
    }

    readonly approvalLabel = blogApprovalLabel;
    readonly approvalColor = blogApprovalColor;

    private readonly isBusy = (): boolean => this.pendingActionId() !== null;

    /** Acciones secundarias de cada fila; `data` es el contenido de esa fila. */
    readonly rowMenuItems: MenuItem[] = [
        {
            label: 'Historial de versiones',
            icon: 'history',
            hidden: (blog: BlogSummary) => !this.hasDetailsTab(blog, 'versiones'),
            command: (blog: BlogSummary) => this.openDetails(blog, 'versiones'),
        },
        {
            label: 'Detalle de vistas',
            icon: 'visibility',
            hidden: (blog: BlogSummary) => !this.hasDetailsTab(blog, 'vistas'),
            command: (blog: BlogSummary) => this.openDetails(blog, 'vistas'),
        },
        {
            label: 'Visibilidad y destinos',
            icon: 'tune',
            hidden: (blog: BlogSummary) => !this.hasDetailsTab(blog, 'destinos'),
            command: (blog: BlogSummary) => this.openDetails(blog, 'destinos'),
        },
        {
            type: 'divider',
            hidden: (blog: BlogSummary) =>
                availableBlogDetailsTabs(blog, this.auth).length === 0 || !this.hasStateOrShareAction(blog),
        },
        {
            label: 'Cambiar plantilla',
            icon: 'palette',
            hidden: (blog: BlogSummary) => !this.canChangeTemplate(blog),
            disabled: this.isBusy,
            command: (blog: BlogSummary) => this.openTemplateDialog(blog),
        },
        {
            label: 'Compartir',
            icon: 'share',
            hidden: (blog: BlogSummary) => !this.canShareBlog(blog),
            disabled: this.isBusy,
            command: (blog: BlogSummary) => this.openShareDialog(blog),
        },
        {
            label: 'Agregar a proyecto',
            icon: 'create_new_folder',
            hidden: () => !this.canAddToProject(),
            disabled: this.isBusy,
            command: (blog: BlogSummary) => this.openAddToProjectDialog(blog),
        },
        {
            label: 'Publicar',
            icon: 'publish',
            color: 'success',
            hidden: (blog: BlogSummary) => !this.canPublishFromList(blog),
            disabled: this.isBusy,
            command: (blog: BlogSummary) =>
                this.canChangeState(blog) ? this.changeState(blog) : this.publishDocument(blog),
        },
        {
            label: 'Archivar',
            icon: 'inventory_2',
            color: 'warning',
            hidden: (blog: BlogSummary) => !(this.canChangeState(blog) && blog.estado === 'PUBLICADO'),
            disabled: this.isBusy,
            command: (blog: BlogSummary) => this.changeState(blog),
        },
        {
            label: 'Restaurar borrador',
            icon: 'restore',
            hidden: (blog: BlogSummary) => !this.canRestoreToDraft(blog),
            disabled: this.isBusy,
            command: (blog: BlogSummary) => this.restoreToDraft(blog),
        },
        { type: 'divider', hidden: () => !this.canDelete() },
        {
            label: 'Eliminar',
            icon: 'delete_outline',
            color: 'error',
            hidden: () => !this.canDelete(),
            disabled: this.isBusy,
            command: (blog: BlogSummary) => void this.deleteBlog(blog),
        },
    ];

    hasDetailsTab(blog: BlogSummary, tab: BlogDetailsTab): boolean {
        return availableBlogDetailsTabs(blog, this.auth).includes(tab);
    }

    hasMoreActions(blog: BlogSummary): boolean {
        return availableBlogDetailsTabs(blog, this.auth).length > 0 || this.hasStateOrShareAction(blog) || this.canDelete();
    }

    private hasStateOrShareAction(blog: BlogSummary): boolean {
        return (
            this.canShareBlog(blog) ||
            this.canAddToProject() ||
            this.canChangeTemplate(blog) ||
            this.canPublishFromList(blog) ||
            (this.canChangeState(blog) && blog.estado === 'PUBLICADO') ||
            this.canRestoreToDraft(blog)
        );
    }

    canAddToProject(): boolean {
        return (
            this.auth.hasPermission(PROYECTO_PERMISSIONS.crear) ||
            this.auth.hasPermission(PROYECTO_PERMISSIONS.editar) ||
            this.auth.hasPermission(PROYECTO_PERMISSIONS.verTodos)
        );
    }

    openAddToProjectDialog(blog: BlogSummary): void {
        if (!this.canAddToProject()) return;
        this.dialog
            .open(AddToProjectDialogComponent, {
                data: { blogId: blog.id, blogTitulo: blog.titulo },
                width: '28rem',
                maxWidth: 'calc(100vw - 1rem)',
            })
            .afterClosed()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe();
    }

    private canPublishFromList(blog: BlogSummary): boolean {
        return (this.canChangeState(blog) && blog.estado !== 'PUBLICADO') || this.canRequestDocumentPublish(blog);
    }

    /** Panel lateral con historial de versiones, vistas y visibilidad/destinos del contenido. */
    openDetails(blog: BlogSummary, tab: BlogDetailsTab): void {
        if (!this.hasDetailsTab(blog, tab)) return;
        this.dialog.open<BlogDetailsSheetComponent, BlogDetailsSheetData>(BlogDetailsSheetComponent, {
            data: { blog, tab, basePath: this.blogBasePath, onChange: () => this.loadBlogs() },
            position: { top: '0', right: '0' },
            width: 'min(38rem, 100vw)',
            maxWidth: '100vw',
            height: '100%',
            maxHeight: '100%',
            panelClass: 'blog-side-sheet',
            ariaLabelledBy: BLOG_DETAILS_SHEET_TITLE_ID,
            autoFocus: 'dialog',
        });
    }

    destinationSummary(blog: BlogSummary): string {
        return blogListDestinationSummary(blog);
    }

    /**
     * `PATCH /estado` solo acepta BORRADOR/ARCHIVADO para documentos (CIRCULARES,
     * MANUALES, PROCEDIMIENTOS, POLITICAS) — pasar a PUBLICADO por esa ruta da 409.
     * Publicar un documento exige una versión ya VALIDADO vía
     * `POST /versiones/{versionId}/publicar`, que solo se ofrece en el editor
     * (necesita saber cuál versión está validada). Por eso aquí, para documentos,
     * solo se habilita "Archivar" cuando ya está PUBLICADO; nunca "Publicar".
     */
    canChangeState(blog: BlogSummary): boolean {
        const isAuthor = this.isAuthor(blog);
        if (blogFollowsApprovalFlow(blog)) {
            return blog.estado === 'PUBLICADO' && (isAuthor || this.canArchive());
        }
        return isAuthor || (blog.estado === 'PUBLICADO' ? this.canArchive() : this.canPublish());
    }

    /**
     * Un documento BORRADOR/ARCHIVADO no tiene botón directo (ver `canChangeState`):
     * `PATCH /estado` a PUBLICADO da 409 para documentos. Para volver a PUBLICADO
     * hace falta una versión ya VALIDADO, publicada vía
     * `POST /versiones/{versionId}/publicar`.
     */
    canRequestDocumentPublish(blog: BlogSummary): boolean {
        if (!blogFollowsApprovalFlow(blog) || blog.estado === 'PUBLICADO') return false;
        const isAuthor = this.isAuthor(blog);
        return isAuthor || this.canPublish();
    }

    /**
     * Publica directo desde la lista, igual que "Restaurar borrador": busca la
     * versión más reciente en estado VALIDADO y la publica. Si no hay ninguna
     * validada, no hay nada que publicar por aquí — hace falta crear una versión
     * nueva y que el grupo revisor la valide desde el editor.
     */
    publishDocument(blog: BlogSummary): void {
        if (!this.canRequestDocumentPublish(blog) || this.pendingActionId() !== null) return;

        this.pendingActionId.set(blog.id);
        this.actionError.set('');
        this.blogsApi
            .listVersions(blog.id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (response) => {
                    if (!response.success || !response.data) {
                        this.pendingActionId.set(null);
                        this.actionError.set(response.message || 'No se pudo consultar el historial de versiones.');
                        return;
                    }
                    const validated = [...response.data]
                        .sort((left, right) => right.numero - left.numero)
                        .find((version) => version.estado === 'VALIDADO');
                    if (!validated) {
                        this.pendingActionId.set(null);
                        this.actionError.set(
                            'No hay una versión validada para publicar. Crea una nueva versión y pide su validación desde el editor.',
                        );
                        return;
                    }

                    this.blogsApi
                        .publishVersion(blog.id, validated.id)
                        .pipe(
                            takeUntilDestroyed(this.destroyRef),
                            finalize(() => this.pendingActionId.set(null)),
                        )
                        .subscribe({
                            next: (publishResponse) => {
                                if (!publishResponse.success) {
                                    this.actionError.set(publishResponse.message || 'No se pudo publicar el documento.');
                                    return;
                                }
                                this.toast.success('Documento publicado.');
                                this.loadBlogs();
                            },
                            error: (error: unknown) =>
                                this.actionError.set(getErrorMessage(error, 'No se pudo publicar el documento.')),
                        });
                },
                error: (error: unknown) => {
                    this.pendingActionId.set(null);
                    this.actionError.set(getErrorMessage(error, 'No se pudo consultar el historial de versiones.'));
                },
            });
    }

    /**
     * Para documentos, salir de ARCHIVADO no requiere una versión validada:
     * `PATCH /estado` a BORRADOR sí está permitido (solo PUBLICADO da 409).
     */
    canRestoreToDraft(blog: BlogSummary): boolean {
        if (!blogFollowsApprovalFlow(blog) || blog.estado !== 'ARCHIVADO') return false;
        const isAuthor = this.isAuthor(blog);
        return isAuthor || this.canEdit();
    }

    restoreToDraft(blog: BlogSummary): void {
        if (!this.canRestoreToDraft(blog)) return;

        this.pendingActionId.set(blog.id);
        this.actionError.set('');
        this.blogsApi
            .updateState(blog.id, 'BORRADOR')
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.pendingActionId.set(null)),
            )
            .subscribe({
                next: (response) => {
                    if (!response.success) {
                        this.actionError.set(response.message || 'No se pudo restaurar el borrador.');
                        return;
                    }
                    this.toast.success('Documento restaurado a borrador.');
                    this.loadBlogs();
                },
                error: (error: unknown) =>
                    this.actionError.set(getErrorMessage(error, 'No se pudo restaurar el borrador.')),
            });
    }

    changeState(blog: BlogSummary): void {
        const nextState: BlogState = blog.estado === 'PUBLICADO' ? 'ARCHIVADO' : 'PUBLICADO';
        if (!this.canChangeState(blog)) return;

        this.pendingActionId.set(blog.id);
        this.actionError.set('');
        this.blogsApi
            .updateState(blog.id, nextState)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.pendingActionId.set(null)),
            )
            .subscribe({
                next: (response) => {
                    if (!response.success) {
                        this.actionError.set(response.message || 'No se pudo actualizar el estado del blog.');
                        return;
                    }
                    this.toast.success(nextState === 'PUBLICADO' ? 'Blog publicado.' : 'Blog archivado.');
                    this.loadBlogs();
                },
                error: (error: unknown) =>
                    this.actionError.set(getErrorMessage(error, 'No se pudo actualizar el estado del blog.')),
            });
    }

    async deleteBlog(blog: BlogSummary): Promise<void> {
        if (!this.canDelete()) return;
        const confirmed = await this.confirm.ask({
            title: '¿Eliminar Documento?',
            message: `Se eliminará «${blog.titulo}». Esta acción no se puede deshacer.`,
            confirmLabel: 'Eliminar',
            color: 'error',
            icon: 'delete_outline',
        });
        if (!confirmed) return;

        this.pendingActionId.set(blog.id);
        this.actionError.set('');
        this.blogsApi
            .delete(blog.id)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.pendingActionId.set(null)),
            )
            .subscribe({
                next: (response) => {
                    if (!response.success) {
                        this.actionError.set(response.message || 'No se pudo eliminar el Documento.');
                        return;
                    }
                    if (this.blogs().length === 1 && this.page() > 1) {
                        this.page.update((page) => page - 1);
                    }
                    this.toast.success('Documento eliminado.');
                    this.loadBlogs();
                },
                error: (error: unknown) =>
                    this.actionError.set(getErrorMessage(error, 'No se pudo eliminar el Documento.')),
            });
    }

    /** `PATCH /plantilla` exige autor o `blogs.editar`. */
    canChangeTemplate(blog: BlogSummary): boolean {
        return this.canEdit() || this.isAuthor(blog);
    }

    openTemplateDialog(blog: BlogSummary): void {
        if (!this.canChangeTemplate(blog)) return;
        this.dialog
            .open<BlogTemplateDialogComponent, BlogTemplateDialogData, string | null>(BlogTemplateDialogComponent, {
                data: { blogId: blog.id, plantillaId: blog.plantillaId ?? null },
                width: '32rem',
                maxWidth: 'calc(100vw - 1rem)',
                autoFocus: 'first-tabbable',
            })
            .afterClosed()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((plantillaId) => {
                if (plantillaId !== undefined) this.loadBlogs();
            });
    }

    /** La API deja compartir al autor aunque no tenga `blogs.compartir`. */
    canShareBlog(blog: BlogSummary): boolean {
        return this.canShare() || this.isAuthor(blog);
    }

    openShareDialog(blog: BlogSummary): void {
        if (!this.canShareBlog(blog)) return;
        const data: BlogShareDialogData = {
            blogId: blog.id,
            visibility: blog.visibilidad,
            canShare: true,
        };
        this.dialog
            .open<BlogShareDialogComponent, BlogShareDialogData, BlogVisibility>(
                BlogShareDialogComponent,
                {
                    data,
                    width: '58rem',
                    maxWidth: 'calc(100vw - 1rem)',
                    autoFocus: 'first-tabbable',
                },
            )
            .afterClosed()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.loadBlogs());
    }

    private isAuthor(blog: BlogSummary): boolean {
        return isBlogAuthor(blog, this.auth.user()?.id);
    }

    private resetAndLoad(): void {
        this.page.set(1);
        this.loadBlogs();
    }

    /**
     * `mis-blogs`/`blogs` (ver-todos) requieren `blogs.crear`/`blogs.ver-todos` en el backend;
     * un usuario con solo `blogs.ver` (p. ej. el enlace "Blogs" del nav móvil, o cualquier
     * sección de categoría sin `ver-todos`) recibiría 403 ahí, así que cae a `disponibles`
     * (JWT solamente, filtrado por audiencia).
     *
     * `blog-ver-<categoria>` es otra alternativa a `ver-todos` para `GET /blogs`, pero
     * acotada a esa categoría y filtrada por área/cargo del usuario en el backend (a
     * diferencia de `ver-todos`, que no filtra). Por eso también usa `list()`, no
     * `disponibles` (que solo trae publicado+validado, no borradores/archivados propios
     * de su audiencia).
     */
    private selectListRequest(query: BlogListQuery): Observable<BlogApiResponse<BlogSummary[]>> {
        return this.blogListData.selectListRequest(this.category(), query);
    }

    /**
     * Solo el conteo simple (`totalVistas`), no el detalle por usuario — igual
     * que la ficha del documento en el editor, `GET /vistas` exige ser autor o
     * tener `blogs.ver-todos`, así que se omite en silencio para el resto.
     */
    private loadVisitCounts(items: BlogSummary[]): void {
        const canViewAll = this.auth.hasPermission(BLOG_PERMISSIONS.viewAll);
        const userId = this.auth.user()?.id;
        for (const blog of items) {
            if (!canViewAll && !isBlogAuthor(blog, userId)) continue;
            this.blogListData
                .getVisitCount(blog.id)
                .pipe(takeUntilDestroyed(this.destroyRef))
                .subscribe({
                    next: (totalVistas) => {
                        if (totalVistas === null) return;
                        this.visitCounts.update((counts) => new Map(counts).set(blog.id, totalVistas));
                    },
                    error: () => undefined,
                });
        }
    }
}
