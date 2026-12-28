import { DatePipe, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, ElementRef, PLATFORM_ID, computed, effect, inject, signal, viewChild } from '@angular/core';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { NavigationHistoryService } from '@core/services/navigation-history.service';
import {
  AppButtonComponent,
  AppButtonToggleComponent,
  AppBadgeComponent,
  AppCardComponent,
  AppInputComponent,
  AppMultiSelectComponent,
  AppPageHeaderComponent,
  AppSelectComponent,
  ToastService,
} from '@shared/ui';
import type { BadgeColor, SelectOption } from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';
import { OrganizationCatalogApi } from '@core/services/organization-catalog.api';
import type { Area, Cargo } from '@core/models/organization-catalog.model';
import { debounceTime, finalize, forkJoin, fromEvent, interval, of, Subject } from 'rxjs';
import {
  blogCategoryLabel,
  isBlogAuthor,
  isBlogCategory,
  isOpenToActiveUsersWithoutDestination,
  normalizeTagNames,
} from '../../models/blog.models';
import {
  hasUserValidated,
  isVersionDraft,
  isVersionPending,
  isVersionReplaced,
  reviewerProgress,
  versionStateColor,
  versionDisplayName,
  versionStateLabel,
} from '../../models/version-review.utils';
import type {
  Blog,
  BlogAcuse,
  BlogAreaDestination,
  BlogCategory,
  BlogCargoDestination,
  BlogMedia,
  BlogVersion,
  BlogVisibility,
  BlogVisits,
  CreateBlogRequest,
  ReviewGroup,
  UpdateBlogRequest,
} from '../../models/blog.models';
import { BlogsApi } from '../../services/blogs.api';
import { ReviewGroupsApi } from '../../services/review-groups.api';
import { BlogTemplatesApi } from '../../services/blog-templates.api';
import {
  BlogTemplateDialogComponent,
  type BlogTemplateDialogData,
} from '../../components/template-dialog/template-dialog';
import { blogTemplateStyleVars, DEFAULT_PDF_VIEWER } from '../../models/blog-template.models';
import type { BlogTemplate } from '../../models/blog-template.models';
import { ThemeService } from '@core/services/theme.service';
import {
  MediaUploaderComponent,
  type BlogMediaUploadResult,
} from '../../components/media-uploader/media-uploader';
import { MarkdownEditorComponent } from '../../components/markdown-editor/markdown-editor';
import {
  PREVIEW_ANCHOR_SELECTOR,
  extractMarkdownAnchors,
  resolvePreviewScrollTop,
} from '../../components/markdown-editor/markdown-scroll-sync';
import type { MarkdownPreviewAnchor } from '../../components/markdown-editor/markdown-scroll-sync';
import { MarkdownPreview } from '../../components/markdown-preview/markdown-preview';
import { BlogTagInputComponent } from '../../components/tag-input/tag-input';
import { BlogVisibilitySelectComponent } from '../../components/visibility-select/visibility-select';
import { BlogShareDialogComponent } from '../../components/share-dialog/share-dialog';
import type { BlogShareDialogData } from '../../components/share-dialog/share-dialog';
import type { BlogEditorCanDeactivate } from '../../guards/blog-editor.guard';
import { BLOG_PERMISSIONS } from '../../models/blog-permissions';
import { UserDirectoryService } from '@core/services/user-directory.service';

type EditorLayout = 'editor' | 'split' | 'preview';
type MobileEditorTab = 'editor' | 'preview';
type DetailsTab = 'datos' | 'clasificacion' | 'revision' | 'visibilidad';

function isValidTitle(value: string): boolean {
  return value.trim().length > 0;
}

@Component({
  selector: 'app-blog-editor',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    DatePipe,
    MatIconModule,
    MatTabsModule,
    RouterLink,
    AppBadgeComponent,
    AppButtonComponent,
    AppButtonToggleComponent,
    AppCardComponent,
    AppInputComponent,
    AppMultiSelectComponent,
    AppPageHeaderComponent,
    AppSelectComponent,
    BlogTagInputComponent,
    BlogVisibilitySelectComponent,
    MarkdownEditorComponent,
    MarkdownPreview,
    MediaUploaderComponent,
    NgxExtendedPdfViewerModule,
  ],
  templateUrl: './blog-editor.html',
  styleUrl: './blog-editor.scss',
  host: {
    '(window:beforeunload)': 'handleBeforeUnload($event)',
  },
})
export class BlogEditorComponent implements BlogEditorCanDeactivate {
  private readonly formBuilder = inject(FormBuilder);
  /** Nombres de usuario a partir de su ID (revisores, vistas, acuses, autor). */
  readonly users = inject(UserDirectoryService);
  private readonly blogsApi = inject(BlogsApi);
  private readonly reviewGroupsApi = inject(ReviewGroupsApi);
  private readonly templatesApi = inject(BlogTemplatesApi);
  private readonly theme = inject(ThemeService);
  private readonly organizationCatalog = inject(OrganizationCatalogApi);
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  /** El visor de PDF solo corre en el navegador; el template lo usa para no renderizarlo en SSR. */
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly editorView = viewChild(MarkdownEditorComponent);
  private readonly previewPane = viewChild<ElementRef<HTMLElement>>('previewPane');
  private readonly previewSurface = viewChild<ElementRef<HTMLElement>>('previewSurface');
  private previewSyncFrame: number | null = null;
  private readonly focusOutRequests = new Subject<void>();

  readonly form = this.formBuilder.nonNullable.group({
    titulo: ['', [Validators.required, Validators.maxLength(250), Validators.pattern(/\S/)]],
    descripcion: ['', [Validators.maxLength(500)]],
    etiquetas: this.formBuilder.nonNullable.control<string[]>([]),
    portadaUrl: [''],
    codigo: [''],
    tipoProceso: [''],
    macroproceso: [''],
    proceso: [''],
    subproceso: [''],
    plantillaId: this.formBuilder.control<string | null>(null),
    visibilidad: this.formBuilder.nonNullable.control<BlogVisibility>('PRIVADO'),
    contenidoMd: [''],
    contenidoPdfMediaId: this.formBuilder.control<number | null>(null),
    areaDestinoIds: this.formBuilder.nonNullable.control<number[]>([]),
    cargoDestinoIds: this.formBuilder.nonNullable.control<number[]>([]),
    grupoRevisionId: this.formBuilder.control<number | null>(null),
    apartadosAfectados: [''],
  });

  readonly category = signal<BlogCategory>('BLOG');
  readonly blogId = signal<number | null>(null);
  readonly mediaIds = signal<number[]>([]);
  readonly areas = signal<Area[]>([]);
  readonly cargos = signal<Cargo[]>([]);
  readonly reviewGroups = signal<ReviewGroup[]>([]);
  readonly templates = signal<BlogTemplate[]>([]);
  /** Plantilla elegida en el formulario; la vista previa se ve igual que al publicarse. */
  readonly selectedTemplate = computed<BlogTemplate | null>(() => {
    this.formRevision();
    const id = this.form.controls.plantillaId.value;
    return id ? (this.templates().find((template) => template.id === id) ?? null) : null;
  });
  readonly previewTemplateVars = computed(() => {
    const template = this.selectedTemplate();
    return template ? blogTemplateStyleVars(template, this.theme.darkMode() ? 'oscuro' : 'claro') : {};
  });
  readonly loadingTemplates = signal(false);
  readonly versions = signal<BlogVersion[]>([]);
  readonly currentBlog = signal<Blog | null>(null);
  readonly visits = signal<BlogVisits | null>(null);
  readonly loadingVisits = signal(false);
  readonly visitsError = signal<string | null>(null);
  readonly acuses = signal<BlogAcuse[] | null>(null);
  readonly loadingAcuses = signal(false);
  readonly acusesError = signal<string | null>(null);
  readonly savedAreaDestinations = signal<BlogAreaDestination[]>([]);
  readonly savedCargoDestinations = signal<BlogCargoDestination[]>([]);
  readonly loadingDestinations = signal(false);
  // Edición: separados del `form` a propósito. `PATCH /destino` no crea versión ni
  // toca el contenido, así que no deben contar para hasUnsavedChanges ni el submit
  // principal (que si lo requiere, sí crearía una versión nueva).
  readonly destinationAreaIds = signal<number[]>([]);
  readonly destinationCargoIds = signal<number[]>([]);
  readonly savingDestinations = signal(false);
  readonly destinationsError = signal<string | null>(null);
  readonly loadingReviewGroups = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly publishingVersionId = signal<number | null>(null);
  readonly reactivatingVersionId = signal<number | null>(null);
  readonly canEditContent = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saveError = signal<string | null>(null);
  readonly saveHint = signal<string | null>(null);
  readonly lastSavedAt = signal<number | null>(null);
  readonly currentTime = signal(Date.now());
  readonly previewMarkdown = signal('');
  private readonly previewSourceAnchors = computed(() => extractMarkdownAnchors(this.previewMarkdown()));
  readonly coverPreviewUrl = signal('');
  /** URL del PDF adjunto como contenido (reemplaza el Markdown al leerse). */
  readonly contenidoPdfUrl = signal<string | null>(null);
  readonly pdfPreviewSettings = DEFAULT_PDF_VIEWER;
  readonly pdfPreviewLoadState = signal<'loading' | 'loaded' | 'error'>('loading');
  readonly pdfPreviewLoadPercent = signal(0);
  onPdfPreviewLoadingStarts(): void {
    this.pdfPreviewLoadState.set('loading');
    this.pdfPreviewLoadPercent.set(0);
  }
  onPdfPreviewProgress(percent: number): void {
    this.pdfPreviewLoadPercent.set(percent);
  }
  onPdfPreviewLoaded(): void {
    this.pdfPreviewLoadState.set('loaded');
  }
  onPdfPreviewLoadingFailed(): void {
    this.pdfPreviewLoadState.set('error');
  }
  readonly isMobile = signal(false);
  readonly layout = signal<EditorLayout>('editor');
  readonly mobileTab = signal<MobileEditorTab>('editor');
  readonly layoutOptions: SelectOption<EditorLayout>[] = [
    { value: 'editor', label: 'Editor' },
    { value: 'split', label: 'Dividido' },
    { value: 'preview', label: 'Vista previa' },
  ];
  readonly mobileTabOptions: SelectOption<MobileEditorTab>[] = [
    { value: 'editor', label: 'Editor' },
    { value: 'preview', label: 'Vista previa' },
  ];
  // Panel de datos/configuración: abierto al crear (hay que llenar título y demás antes
  // de poder guardar), cerrado al editar — ahí la prioridad es el contenido (Markdown o
  // PDF), no volver a revisar metadatos ya cargados. Se abre/cierra con el botón del header.
  readonly detailsOpen = signal(!this.isEditMode);
  // Un solo panel de detalles con pestañas en vez de varias tarjetas apiladas:
  // una sección visible a la vez, "Datos" primero porque siempre aplica.
  readonly detailsTab = signal<DetailsTab>('datos');
  readonly detailsTabs = computed(() => [
    { key: 'datos' as const, label: 'Datos', icon: 'description' },
    ...(this.supportsClassificationMetadata()
      ? [{ key: 'clasificacion' as const, label: 'Clasificación', icon: 'account_tree' }]
      : []),
    ...(this.requiresValidation()
      ? [{ key: 'revision' as const, label: 'Revisión', icon: 'rate_review' }]
      : []),
    { key: 'visibilidad' as const, label: 'Visibilidad', icon: 'visibility' },
  ]);
  readonly detailsTabIndex = computed(() => {
    const index = this.detailsTabs().findIndex((tab) => tab.key === this.detailsTab());
    return index === -1 ? 0 : index;
  });
  // Solo aparecen al editar; arrancan colapsadas por ser información de consulta. El
  // historial se abre solo cuando hay una versión que el usuario debe atender.
  readonly versionsHistoryCollapsed = signal(true);
  readonly visitsCollapsed = signal(true);
  readonly acusesCollapsed = signal(true);
  readonly stateLabel = versionStateLabel;
  readonly versionName = versionDisplayName;
  readonly stateColor = versionStateColor;
  readonly reviewerProgress = reviewerProgress;
  /** Versión BORRADOR en curso: al editar se sigue trabajando sobre ella hasta enviarla. */
  readonly draftVersion = computed(() => this.versions().find((version) => isVersionDraft(version)) ?? null);
  readonly versionsAwaitingAction = computed(
    () => this.versions().filter((version) => this.versionNeedsAction(version)).length,
  );
  /** Plantilla actual al editar (se cambia fuera del formulario, con `PATCH /plantilla`). */
  readonly currentTemplateName = computed(() => {
    this.formRevision();
    const id = this.form.controls.plantillaId.value;
    if (!id) return 'Sin plantilla';
    return this.templates().find((template) => template.id === id)?.nombre ?? 'Plantilla asignada';
  });
  /** La API deja compartir al autor aunque no tenga `blogs.compartir`. */
  readonly canShare = computed(() => {
    const authorId = this.currentBlog()?.autor?.id;
    return (
      this.auth.hasPermission(BLOG_PERMISSIONS.share) ||
      (authorId !== undefined && authorId === this.auth.user()?.id)
    );
  });
  readonly categoryLabel = computed(() => blogCategoryLabel(this.category()));
  readonly openToActiveUsers = computed(() =>
    isOpenToActiveUsersWithoutDestination(this.category()),
  );
  readonly requiresValidation = computed(() => this.category() !== 'BLOG');
  readonly supportsAudienceTarget = computed(() => this.category() !== 'BLOG');
  readonly supportsClassificationMetadata = computed(() => this.category() !== 'BLOG');
  /** Cualquier categoría puede llevar un PDF adjunto que se muestra en vez del Markdown. */
  readonly supportsPdfContent = computed(() => true);
  /**
   * A diferencia de MANUALES/PROCEDIMIENTOS/POLITICAS (grupo siempre obligatorio),
   * una CIRCULAR decide caso por caso: con grupo sigue el flujo de validación, sin
   * grupo se publica de inmediato. Ver AGENTS circulares.md §1.
   */
  readonly reviewGroupRequired = computed(() => this.requiresValidation() && this.category() !== 'CIRCULARES');
  readonly reviewGroupSelected = computed(() => {
    this.formRevision();
    return this.form.controls.grupoRevisionId.value !== null;
  });
  /** CIRCULARES sin grupo revisor: `POST`/`PUT` la publica de inmediato, sin pasar por validación. */
  readonly willPublishImmediately = computed(
    () => this.category() === 'CIRCULARES' && !this.reviewGroupSelected(),
  );
  readonly canViewVisits = computed(() => {
    const isAuthor = isBlogAuthor(this.currentBlog(), this.auth.user()?.id);
    return isAuthor || this.auth.hasPermission(BLOG_PERMISSIONS.viewAll);
  });
  readonly canViewVisitDetail = computed(() => this.auth.hasPermission(BLOG_PERMISSIONS.viewVisitDetail));
  /** `GET /acuses` exige autor o `blogs.ver-todos` (igual que `canViewVisits`); solo aplica a circulares ya publicadas. */
  readonly showAcuses = computed(
    () => this.category() === 'CIRCULARES' && this.currentBlog()?.estado === 'PUBLICADO' && this.canViewVisits(),
  );
  readonly areaOptions = computed<SelectOption<number>[]>(() =>
    this.areas().map((area) => ({
      value: area.id,
      label: area.nombre || `Área #${area.id}`,
    })),
  );
  readonly templateOptions = computed<SelectOption<string | null>[]>(() => [
    { value: null, label: 'Sin plantilla' },
    ...this.templates().map((template) => ({ value: template.id, label: template.nombre })),
  ]);
  readonly assignableReviewGroups = computed(() =>
    this.reviewGroups().filter((group) => group.usuarioIds.length > 0),
  );
  readonly reviewGroupOptions = computed<SelectOption<number>[]>(() =>
    this.assignableReviewGroups().map((group) => ({
      value: group.id,
      label: `${group.nombre} · ${group.usuarioIds.length} revisores`,
    })),
  );
  readonly cargoOptions = computed<SelectOption<number>[]>(() => {
    const areaNames = new Map(this.areas().map((area) => [area.id, area.nombre]));
    return this.cargos().map((cargo) => ({
      value: cargo.id,
      label: cargo.nombre || `Cargo #${cargo.id}`,
      description: areaNames.get(cargo.areaId) ? `Área: ${areaNames.get(cargo.areaId)}` : undefined,
    }));
  });

  private readonly formRevision = signal(0);
  private readonly savedSnapshot = signal(this.getCurrentSnapshot());
  readonly hasUnsavedChanges = computed(() => {
    this.formRevision();
    return this.getCurrentSnapshot() !== this.savedSnapshot();
  });
  readonly isSplitView = computed(() => this.layout() === 'split' && !this.isMobile());
  readonly showEditor = computed(() =>
    this.isMobile() ? this.mobileTab() === 'editor' : this.layout() !== 'preview',
  );
  readonly showPreview = computed(() =>
    this.isMobile() ? this.mobileTab() === 'preview' : this.layout() !== 'editor',
  );
  readonly saveStatus = computed(() => {
    if (this.saving()) return 'Guardando…';
    if (this.saveError()) return 'No se pudo guardar';
    const hint = this.saveHint();
    if (hint) return hint;
    if (this.hasUnsavedChanges()) return 'Cambios sin guardar';

    const savedAt = this.lastSavedAt();
    if (savedAt === null) {
      return 'Borrador nuevo';
    }

    const elapsed = Math.max(0, this.currentTime() - savedAt);
    if (elapsed < 60_000) return 'Guardado hace menos de un minuto';
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 60) return `Guardado hace ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    return `Guardado hace ${hours} h`;
  });
  readonly saveStatusColor = computed<BadgeColor>(() => {
    if (this.saving()) return 'info';
    if (this.saveError()) return 'error';
    if (this.hasUnsavedChanges() || this.saveHint()) return 'warning';
    return 'success';
  });

  constructor() {

    void this.users.ensureLoaded();
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.formRevision.update((revision) => revision + 1);
      this.previewMarkdown.set(this.form.controls.contenidoMd.value);
      this.coverPreviewUrl.set(this.form.controls.portadaUrl.value);
      this.saveError.set(null);
      this.saveHint.set(null);
    });

    this.focusOutRequests
      .pipe(debounceTime(700), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.saveDraft());

    interval(30_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.saveDraft());

    interval(60_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.currentTime.set(Date.now()));

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.loadForRoute(params);
    });

    this.loadTemplates();

    // La altura cambia al renderizar el Markdown o al terminar de cargar una imagen.
    effect((onCleanup) => {
      const surface = this.previewSurface()?.nativeElement;
      if (!surface || typeof ResizeObserver === 'undefined') return;

      const observer = new ResizeObserver(() => this.schedulePreviewSync());
      observer.observe(surface);
      onCleanup(() => observer.disconnect());
    });
    this.destroyRef.onDestroy(() => {
      if (this.previewSyncFrame !== null) {
        this.document.defaultView?.cancelAnimationFrame(this.previewSyncFrame);
      }
    });

    const windowRef = this.document.defaultView;
    if (windowRef) {
      const mediaQuery = windowRef.matchMedia('(max-width: 767px)');
      this.isMobile.set(mediaQuery.matches);
      fromEvent<MediaQueryListEvent>(mediaQuery, 'change')
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((event) => this.isMobile.set(event.matches));
    }
  }

  get titleErrorMessage(): string | null {
    const control = this.form.controls.titulo;
    if (!control.touched) return null;
    if (control.hasError('required') || !isValidTitle(control.value)) {
      return 'El título es obligatorio.';
    }
    if (control.hasError('maxlength')) return 'El título no puede superar 250 caracteres.';
    return null;
  }

  get descriptionErrorMessage(): string | null {
    const control = this.form.controls.descripcion;
    if (!control.touched || !control.hasError('maxlength')) return null;
    return 'La descripción no puede superar 500 caracteres.';
  }

  get reviewGroupErrorMessage(): string | null {
    const control = this.form.controls.grupoRevisionId;
    return control.touched && control.hasError('required')
      ? 'Selecciona un grupo revisor.'
      : null;
  }

  get sectionsErrorMessage(): string | null {
    const control = this.form.controls.apartadosAfectados;
    return control.touched && (control.hasError('required') || control.hasError('pattern'))
      ? 'Indica al menos un apartado afectado.'
      : null;
  }

  get isEditMode(): boolean {
    return this.route.snapshot.paramMap.has('id');
  }

  canDeactivate(): boolean {
    if (!this.hasUnsavedChanges()) return true;
    if (typeof window === 'undefined') return true;
    return window.confirm('Tienes cambios sin guardar. ¿Quieres salir de esta página?');
  }

  handleBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.hasUnsavedChanges()) return;
    event.preventDefault();
    event.returnValue = '';
  }

  onFormFocusOut(event: FocusEvent): void {
    const formElement = event.currentTarget;
    const nextTarget = event.relatedTarget;
    if (
      formElement instanceof HTMLElement &&
      nextTarget instanceof Node &&
      formElement.contains(nextTarget)
    ) {
      return;
    }
    this.focusOutRequests.next();
  }

  /**
   * `asDraft` (solo documentos): guarda la versión BORRADOR sin enviarla; el grupo y los apartados
   * pueden quedar vacíos hasta enviarla a validación.
   */
  saveDraft(explicit = false, asDraft = false): void {
    if (
      this.loading() ||
      this.loadingDestinations() ||
      this.loadingReviewGroups() ||
      this.saving() ||
      !this.canEditContent()
    )
      return;
    if (this.requiresValidation() && !explicit) return;
    asDraft = asDraft && this.requiresValidation();

    if (asDraft ? !this.isValidForDraft() : !this.form.valid) {
      if (explicit) {
        this.form.markAllAsTouched();
        this.focusInvalidTab();
      }
      if (this.hasUnsavedChanges()) {
        this.saveHint.set(
          this.requiresValidation()
            ? 'Completa los campos requeridos para enviar a validación.'
            : 'Completa los campos requeridos para guardar el borrador.',
        );
      }
      return;
    }

    // Sin cambios: si hay un borrador en curso, "Enviar" igual debe enviarlo a validación.
    const submittingDraft = !asDraft && this.requiresValidation() && this.draftVersion() !== null;
    if (!this.hasUnsavedChanges() && !submittingDraft) {
      const savedId = this.blogId();
      if (asDraft) {
        if (explicit) this.toast.success('El borrador ya está guardado.');
        return;
      }
      if (explicit && savedId !== null) {
        this.navigateToReader(savedId);
      }
      return;
    }

    const id = this.blogId();
    const wasEditMode = this.isEditMode;
    const snapshot = this.getCurrentSnapshot();
    this.saving.set(true);
    this.saveError.set(null);
    this.saveHint.set(null);

    const draftFlag = this.requiresValidation() ? { borrador: asDraft } : {};
    const saveRequest =
      id === null
        ? this.blogsApi.create({ ...this.buildRequest(), ...draftFlag })
        : this.blogsApi.update(id, { ...this.buildUpdateRequest(), ...draftFlag });
    saveRequest
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.saveError.set(response.message || 'No se pudo guardar el borrador.');
            return;
          }

          const savedId = response.data?.id ?? id;
          if (savedId !== null) {
            this.blogId.set(savedId);
            if (this.requiresValidation() && id !== null) this.refreshVersions(savedId);
          }
          this.savedSnapshot.set(snapshot);
          this.lastSavedAt.set(Date.now());
          this.currentTime.set(Date.now());
          if (asDraft && savedId !== null) {
            // El borrador se queda en el editor: al crear se pasa a la ruta de edición para seguir sobre él.
            if (this.getCurrentSnapshot() === snapshot) this.form.markAsPristine();
            this.toast.success('Borrador guardado. No se envió a validación.');
            if (id === null) {
              void this.router.navigate([this.blogsBasePath, savedId, 'editar'], { replaceUrl: true });
            } else {
              this.refreshVersions(savedId);
            }
            return;
          }
          if (this.getCurrentSnapshot() === snapshot) {
            this.form.markAsPristine();
            if (explicit && savedId !== null) {
              this.toast.success(this.saveSuccessMessage(wasEditMode));
              this.navigateToReader(savedId);
            }
          } else {
            this.focusOutRequests.next();
          }
        },
        error: () => this.saveError.set('No se pudo guardar el borrador. Inténtalo nuevamente.'),
      });
  }

  /** Válido para borrador: ignora el grupo revisor y los apartados, que solo se exigen al enviar. */
  /**
   * Cambia la plantilla sin editar el contenido: no crea versión ni pasa por revisión. El control del
   * formulario se actualiza sin marcar cambios pendientes, porque ya quedó guardado.
   */
  openTemplateDialog(): void {
    const id = this.blogId();
    if (id === null || !this.canEditContent()) return;
    this.dialog
      .open<BlogTemplateDialogComponent, BlogTemplateDialogData, string | null>(BlogTemplateDialogComponent, {
        data: { blogId: id, plantillaId: this.form.controls.plantillaId.value ?? null },
        width: '32rem',
        maxWidth: 'calc(100vw - 1rem)',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((plantillaId) => {
        if (plantillaId === undefined) return;
        this.form.controls.plantillaId.setValue(plantillaId, { emitEvent: false });
        const saved = this.savedSnapshot();
        if (saved) {
          try {
            this.savedSnapshot.set(JSON.stringify({ ...JSON.parse(saved), plantillaId }));
          } catch {
            /* el snapshot siempre es JSON; si no, solo quedaría marcado como cambio pendiente */
          }
        }
        this.formRevision.update((revision) => revision + 1);
      });
  }

  private isValidForDraft(): boolean {
    const optionalForDraft = new Set(['grupoRevisionId', 'apartadosAfectados']);
    return Object.entries(this.form.controls).every(
      ([name, control]) => control.disabled || control.valid || optionalForDraft.has(name),
    );
  }

  /** Mensaje del toast tras un guardado explícito: distingue borrador/publicación/validación. */
  private saveSuccessMessage(wasEditMode: boolean): string {
    if (!this.requiresValidation()) {
      return wasEditMode ? 'Blog actualizado.' : 'Blog guardado.';
    }
    if (this.willPublishImmediately()) {
      return wasEditMode ? 'Cambios guardados.' : 'Circular publicada.';
    }
    return wasEditMode ? 'Nueva versión enviada a validación.' : 'Enviado a validación.';
  }

  onContentMediaUploaded(media: BlogMedia): void {
    this.addMedia(media);
  }

  onCoverMediaUploaded(result: BlogMediaUploadResult): void {
    this.form.controls.portadaUrl.setValue(result.media.url);
    this.form.controls.portadaUrl.markAsDirty();
    this.coverPreviewUrl.set(result.media.url);
    this.addMedia(result.media);
  }

  onContentPdfUploaded(result: BlogMediaUploadResult): void {
    // No se agrega a mediaIds: el backend lo adjunta solo a partir de contenidoPdfMediaId.
    this.form.controls.contenidoPdfMediaId.setValue(result.media.id);
    this.form.controls.contenidoPdfMediaId.markAsDirty();
    this.contenidoPdfUrl.set(result.media.url);
  }

  removeContentPdf(): void {
    this.form.controls.contenidoPdfMediaId.setValue(null);
    this.form.controls.contenidoPdfMediaId.markAsDirty();
    this.contenidoPdfUrl.set(null);
  }

  onLayoutChange(layout: EditorLayout): void {
    this.layout.set(layout);
  }

  onMobileTabChange(tab: MobileEditorTab): void {
    this.mobileTab.set(tab);
  }

  onDetailsTabChange(index: number): void {
    const tab = this.detailsTabs()[index];
    if (tab) this.detailsTab.set(tab.key);
  }

  /** Si se intenta guardar con errores en una pestaña oculta, la muestra para que se vean. */
  private focusInvalidTab(): void {
    const controls = this.form.controls;
    if (controls.titulo.invalid || controls.descripcion.invalid) {
      this.detailsOpen.set(true);
      this.detailsTab.set('datos');
      return;
    }
    if (controls.grupoRevisionId.invalid || controls.apartadosAfectados.invalid) {
      this.detailsOpen.set(true);
      this.detailsTab.set('revision');
    }
  }

  openShareDialog(): void {
    const blogId = this.blogId();
    if (!this.canShare() || blogId === null || this.hasUnsavedChanges() || this.saving()) return;

    const data: BlogShareDialogData = {
      blogId,
      visibility: this.form.controls.visibilidad.value,
      canShare: true,
    };
    this.dialog
      .open<BlogShareDialogComponent, BlogShareDialogData, BlogVisibility>(BlogShareDialogComponent, {
        data,
        width: '58rem',
        maxWidth: 'calc(100vw - 1rem)',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((visibility) => {
        if (visibility) {
          this.form.controls.visibilidad.setValue(visibility);
          this.form.controls.visibilidad.markAsPristine();
          this.formRevision.update((revision) => revision + 1);
          this.savedSnapshot.set(this.getCurrentSnapshot());
          this.lastSavedAt.set(Date.now());
        }
      });
  }

  schedulePreviewSync(): void {
    const windowRef = this.document.defaultView;
    if (!windowRef || this.previewSyncFrame !== null) return;

    this.previewSyncFrame = windowRef.requestAnimationFrame(() => {
      this.previewSyncFrame = null;
      this.syncPreviewWithEditor();
    });
  }

  /** Alinea la vista previa con lo que se ve en el editor; el sentido inverso es libre. */
  private syncPreviewWithEditor(): void {
    const pane = this.previewPane()?.nativeElement;
    const position = this.editorView()?.getScrollPosition();
    if (!this.isSplitView() || !pane || !position) return;

    const paneTop = pane.getBoundingClientRect().top;
    const previewAnchors = Array.from(
      pane.querySelectorAll<HTMLElement>(PREVIEW_ANCHOR_SELECTOR),
      (element): MarkdownPreviewAnchor => ({
        kind: /^H[1-6]$/.test(element.tagName) ? 'heading' : 'media',
        top: element.getBoundingClientRect().top - paneTop + pane.scrollTop,
      }),
    );
    const target = resolvePreviewScrollTop(
      position,
      Math.max(0, pane.scrollHeight - pane.clientHeight),
      this.previewSourceAnchors(),
      previewAnchors,
    );
    if (Math.abs(pane.scrollTop - target) > 1) pane.scrollTop = target;
  }

  private loadForRoute(params: ParamMap): void {
    const idParam = params.get('id');
    if (!idParam) {
      this.blogId.set(null);
      const categoryParam = params.get('categoria');
      if (categoryParam !== null && !isBlogCategory(categoryParam)) {
        this.loadError.set('La categoría solicitada no es válida.');
        this.form.disable({ emitEvent: false });
        return;
      }
      this.category.set(categoryParam ?? 'BLOG');
      this.detailsTab.set('datos');
      this.updateValidationRules();
      this.form.enable({ emitEvent: false });
      this.resetForNewBlog();
      const tituloParam = this.route.snapshot.queryParamMap.get('titulo')?.trim();
      if (tituloParam) {
        this.form.controls.titulo.setValue(tituloParam);
        this.form.controls.titulo.markAsTouched();
        void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
      }
      if (this.supportsAudienceTarget()) {
        this.loadReviewGroups();
        void this.loadDestinationCatalogs();
      }
      return;
    }

    const id = Number(idParam);
    if (!Number.isSafeInteger(id) || id < 1) {
      this.loadError.set('No se encontró el blog solicitado.');
      this.form.disable({ emitEvent: false });
      return;
    }

    this.blogId.set(id);
    this.loading.set(true);
    this.loadError.set(null);
    this.form.disable({ emitEvent: false });
    this.blogsApi
      .getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.loading.set(false);
            this.loadError.set(response.message || 'No se pudo cargar el blog.');
            return;
          }
          this.patchBlog(response.data);
        },
        error: () => {
          this.loading.set(false);
          this.loadError.set('No se pudo cargar el blog. Inténtalo nuevamente.');
        },
      });
  }

  private patchBlog(blog: Blog): void {
    const rawTags = (blog.etiquetas as unknown[]) ?? [];
    const normalizedTags = normalizeTagNames(rawTags);
    const mediaIds = Array.isArray(blog.mediaIds)
      ? blog.mediaIds
      : Array.isArray(blog.media)
        ? (blog.media as { id: number }[]).map((m) => m.id)
        : [];
    this.savedAreaDestinations.set(blog.areasDestino);
    this.savedCargoDestinations.set(blog.cargosDestino);
    this.destinationAreaIds.set(blog.areasDestino.map((area) => area.id));
    this.destinationCargoIds.set(blog.cargosDestino.map((cargo) => cargo.id));
    this.destinationsError.set(null);
    this.currentBlog.set(blog);
    this.category.set(blog.categoria);
    this.detailsTab.set('datos');
    this.updateValidationRules();
    this.loadVisits(blog.id);
    this.loadAcuses(blog.id);
    this.canEditContent.set(
      this.auth.hasPermission(BLOG_PERMISSIONS.edit) || isBlogAuthor(blog, this.auth.user()?.id),
    );
    if (this.supportsAudienceTarget()) {
      void this.loadDestinationCatalogs();
    }

    this.form.patchValue(
      {
        titulo: blog.titulo,
        descripcion: blog.descripcion ?? '',
        etiquetas: normalizedTags,
        portadaUrl: blog.portadaUrl ?? '',
        codigo: blog.codigo ?? '',
        tipoProceso: blog.tipoProceso ?? '',
        macroproceso: blog.macroproceso ?? '',
        proceso: blog.proceso ?? '',
        subproceso: blog.subproceso ?? '',
        plantillaId: blog.plantillaId ?? null,
        visibilidad: blog.visibilidad,
        contenidoMd: blog.contenidoMd,
        // Si la API no envió el id (versiones anteriores), se busca por URL entre los archivos del blog:
        // con null, guardar quitaría el PDF de la circular.
        contenidoPdfMediaId:
          blog.contenidoPdfMediaId ??
          (blog.contenidoPdfUrl
            ? (blog.media?.find((item) => item.url === blog.contenidoPdfUrl)?.id ?? null)
            : null),
        areaDestinoIds: blog.areasDestino.map((area) => area.id),
        cargoDestinoIds: blog.cargosDestino.map((cargo) => cargo.id),
        grupoRevisionId: null,
        apartadosAfectados: '',
      },
      { emitEvent: false },
    );
    this.mediaIds.set([...mediaIds]);
    this.previewMarkdown.set(blog.contenidoMd);
    this.coverPreviewUrl.set(blog.portadaUrl ?? '');
    this.contenidoPdfUrl.set(blog.contenidoPdfUrl);
    if (!this.requiresValidation()) {
      this.versions.set([]);
      this.finishBlogLoad();
      return;
    }

    this.loadingReviewGroups.set(true);
    forkJoin({
      groups: this.canEditContent() ? this.reviewGroupsApi.list() : of(null),
      versions: this.blogsApi.listVersions(blog.id),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.loading.set(false);
          this.loadingReviewGroups.set(false);
        }),
      )
      .subscribe({
        next: ({ groups, versions }) => {
          if ((groups !== null && (!groups.success || !groups.data)) || !versions.success || !versions.data) {
            this.loadError.set(
              groups?.message ||
                versions.message ||
                'No se pudo cargar la información de revisión del documento.',
            );
            return;
          }
          this.reviewGroups.set(groups?.data?.filter((group) => group.activo) ?? []);
          this.versions.set([...versions.data].sort((left, right) => right.numero - left.numero));
          this.versionsHistoryCollapsed.set(this.versionsAwaitingAction() === 0);
          this.patchFromDraft();
          const latestVersion = this.versions()[0];
          this.form.patchValue(
            {
              grupoRevisionId:
                latestVersion?.grupoId &&
                this.assignableReviewGroups().some((group) => group.id === latestVersion.grupoId)
                  ? latestVersion.grupoId
                  : null,
              apartadosAfectados: latestVersion?.apartadosAfectados.join('\n') ?? '',
            },
            { emitEvent: false },
          );
          this.finishBlogLoad();
        },
        error: () =>
          this.loadError.set('No se pudo cargar el grupo y el historial de revisión. Inténtalo nuevamente.'),
      });
  }

  /**
   * Si hay un borrador en curso, el formulario muestra su contenido (no el publicado) para seguir
   * editándolo; el grupo y los apartados se toman de la última versión, que es el borrador.
   */
  private patchFromDraft(): void {
    const draft = this.draftVersion();
    if (!draft) return;
    this.form.patchValue(
      {
        titulo: draft.titulo,
        descripcion: draft.descripcion ?? '',
        etiquetas: [...draft.etiquetas],
        portadaUrl: draft.portadaUrlOriginal ?? '',
        contenidoMd: draft.contenidoMd,
        contenidoPdfMediaId: draft.contenidoPdfMediaId,
      },
      { emitEvent: false },
    );
    this.mediaIds.set([...draft.mediaIds]);
    this.previewMarkdown.set(draft.contenidoMd);
    this.coverPreviewUrl.set(draft.portadaUrl ?? '');
    this.contenidoPdfUrl.set(draft.contenidoPdfUrl);
  }

  private resetForNewBlog(): void {
    this.form.reset(
      {
        titulo: '',
        descripcion: '',
        etiquetas: [],
        portadaUrl: '',
        codigo: '',
        tipoProceso: '',
        macroproceso: '',
        proceso: '',
        subproceso: '',
        plantillaId: null,
        visibilidad: 'PRIVADO',
        contenidoMd: '',
        contenidoPdfMediaId: null,
        areaDestinoIds: [],
        cargoDestinoIds: [],
        grupoRevisionId: null,
        apartadosAfectados: '',
      },
      { emitEvent: false },
    );
    this.currentBlog.set(null);
    this.versions.set([]);
    this.visits.set(null);
    this.visitsError.set(null);
    this.acuses.set(null);
    this.acusesError.set(null);
    this.canEditContent.set(true);
    this.mediaIds.set([]);
    this.savedAreaDestinations.set([]);
    this.savedCargoDestinations.set([]);
    this.destinationAreaIds.set([]);
    this.destinationCargoIds.set([]);
    this.destinationsError.set(null);
    this.previewMarkdown.set('');
    this.coverPreviewUrl.set('');
    this.contenidoPdfUrl.set(null);
    this.form.markAsPristine();
    this.formRevision.update((revision) => revision + 1);
    this.savedSnapshot.set(this.getCurrentSnapshot());
    this.lastSavedAt.set(null);
    this.saveError.set(null);
    this.saveHint.set(null);
    this.loadError.set(null);
  }

  private addMedia(media: BlogMedia): void {
    this.mediaIds.update((ids) => (ids.includes(media.id) ? ids : [...ids, media.id]));
  }

  private getCurrentSnapshot(): string {
    return JSON.stringify({
      categoria: this.category(),
      ...this.form.getRawValue(),
      mediaIds: this.mediaIds(),
    });
  }

  private buildRequest(): CreateBlogRequest {
    const value = this.form.getRawValue();
    const request: CreateBlogRequest = {
      titulo: value.titulo.trim(),
      descripcion: value.descripcion.trim() || null,
      contenidoMd: value.contenidoMd,
      portadaUrl: value.portadaUrl.trim() || null,
      visibilidad: value.visibilidad,
      etiquetas: [...value.etiquetas],
      mediaIds: [...this.mediaIds()],
      categoria: this.category(),
      plantillaId: value.plantillaId,
    };
    if (this.supportsPdfContent()) {
      request.contenidoPdfMediaId = value.contenidoPdfMediaId;
    }
    if (this.supportsClassificationMetadata()) {
      request.codigo = value.codigo.trim() || null;
      request.tipoProceso = value.tipoProceso.trim() || null;
      request.macroproceso = value.macroproceso.trim() || null;
      request.proceso = value.proceso.trim() || null;
      request.subproceso = value.subproceso.trim() || null;
    }
    if (this.supportsAudienceTarget()) {
      request.areaDestinoIds = [...value.areaDestinoIds];
      request.cargoDestinoIds = [...value.cargoDestinoIds];
      request.grupoRevisionId = value.grupoRevisionId ?? undefined;
      request.apartadosAfectados = this.getAffectedSections(value.apartadosAfectados);
    }
    return request;
  }

  private buildUpdateRequest(): UpdateBlogRequest {
    const request = this.buildRequest();
    return {
      titulo: request.titulo,
      descripcion: request.descripcion,
      contenidoMd: request.contenidoMd,
      portadaUrl: request.portadaUrl,
      visibilidad: request.visibilidad,
      etiquetas: request.etiquetas,
      mediaIds: request.mediaIds,
      plantillaId: request.plantillaId,
      ...(this.supportsPdfContent() ? { contenidoPdfMediaId: request.contenidoPdfMediaId } : {}),
      ...(this.supportsClassificationMetadata()
        ? {
            codigo: request.codigo,
            tipoProceso: request.tipoProceso,
            macroproceso: request.macroproceso,
            proceso: request.proceso,
            subproceso: request.subproceso,
          }
        : {}),
      ...(this.supportsAudienceTarget()
        ? {
            grupoRevisionId: request.grupoRevisionId,
            apartadosAfectados: request.apartadosAfectados,
          }
        : {}),
    };
  }

  private updateValidationRules(): void {
    const groupControl = this.form.controls.grupoRevisionId;
    const sectionsControl = this.form.controls.apartadosAfectados;
    if (this.reviewGroupRequired()) {
      groupControl.setValidators(Validators.required);
      sectionsControl.setValidators([Validators.required, Validators.pattern(/\S/)]);
    } else {
      groupControl.clearValidators();
      sectionsControl.clearValidators();
    }
    groupControl.updateValueAndValidity({ emitEvent: false });
    sectionsControl.updateValueAndValidity({ emitEvent: false });
  }

  private getAffectedSections(value: string): string[] {
    return [
      ...new Set(
        value
          .split(/\r?\n/)
          .map((section) => section.trim())
          .filter(Boolean),
      ),
    ];
  }

  private finishBlogLoad(): void {
    this.form.enable({ emitEvent: false });
    if (!this.canEditContent()) this.form.disable({ emitEvent: false });
    this.loading.set(false);
    this.form.markAsPristine();
    this.formRevision.update((revision) => revision + 1);
    this.savedSnapshot.set(this.getCurrentSnapshot());
  }

  private loadTemplates(): void {
    this.loadingTemplates.set(true);
    this.templatesApi
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingTemplates.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (response.success && response.data) this.templates.set(response.data);
        },
        // El selector de plantilla es informativo; si falla, simplemente queda
        // vacío y el usuario sigue guardando sin plantilla.
        error: () => undefined,
      });
  }

  private loadReviewGroups(): void {
    this.loadingReviewGroups.set(true);
    this.reviewGroups.set([]);
    this.reviewGroupsApi
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingReviewGroups.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.loadError.set(response.message || 'No se pudieron cargar los grupos de revisión.');
            return;
          }
          this.reviewGroups.set(response.data.filter((group) => group.activo));
        },
        error: () =>
          this.loadError.set('No se pudieron cargar los grupos de revisión. Inténtalo nuevamente.'),
      });
  }

  private refreshVersions(blogId: number): void {
    this.blogsApi
      .listVersions(blogId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.saveError.set(
              response.message || 'La versión se guardó, pero no se pudo actualizar el historial.',
            );
            return;
          }
          this.versions.set([...response.data].sort((left, right) => right.numero - left.numero));
        },
        error: () =>
          this.saveError.set(
            'La versión se guardó, pero no se pudo actualizar el historial. Actualiza la página.',
          ),
      });
  }

  private loadVisits(blogId: number): void {
    if (!this.canViewVisits()) return;
    this.loadingVisits.set(true);
    this.visitsError.set(null);
    this.blogsApi
      .getVisits(blogId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingVisits.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.visitsError.set(response.message || 'No se pudieron cargar las vistas.');
            return;
          }
          this.visits.set(response.data);
        },
        error: () => this.visitsError.set('No se pudieron cargar las vistas. Inténtalo nuevamente.'),
      });
  }

  private loadAcuses(blogId: number): void {
    if (!this.showAcuses()) return;
    this.loadingAcuses.set(true);
    this.acusesError.set(null);
    this.blogsApi
      .getAcuses(blogId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAcuses.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.acusesError.set(response.message || 'No se pudieron cargar los acuses de enterado.');
            return;
          }
          this.acuses.set(response.data);
        },
        error: () =>
          this.acusesError.set('No se pudieron cargar los acuses de enterado. Inténtalo nuevamente.'),
      });
  }

  /** Misma regla que `VersionReviewPage.canValidate`: revisor asignado que aún no valida. */
  canReviewVersion(version: BlogVersion): boolean {
    const userId = this.auth.user()?.id ?? null;
    return (
      isVersionPending(version) &&
      version.revisores.some((reviewer) => reviewer.usuarioId === userId) &&
      !hasUserValidated(version, userId)
    );
  }

  versionNeedsAction(version: BlogVersion): boolean {
    return this.canReviewVersion(version) || this.canPublishVersion(version);
  }

  versionReviewLink(version: BlogVersion): (string | number | null)[] {
    return [this.blogsBasePath, 'pendientes-validacion', this.blogId(), 'versiones', version.id];
  }

  canPublishVersion(version: BlogVersion): boolean {
    const blog = this.currentBlog();
    const isAuthor = isBlogAuthor(blog, this.auth.user()?.id);
    return version.estado === 'VALIDADO' && (isAuthor || this.auth.hasPermission(BLOG_PERMISSIONS.publish));
  }

  publishVersion(version: BlogVersion): void {
    const blog = this.currentBlog();
    if (!blog || !this.canPublishVersion(version) || this.publishingVersionId() !== null) return;

    this.publishingVersionId.set(version.id);
    this.blogsApi
      .publishVersion(blog.id, version.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.publishingVersionId.set(null)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.saveError.set(response.message || 'No se pudo publicar la versión.');
            return;
          }
          this.toast.success('La versión validada fue publicada.');
          this.versions.update((items) =>
            items.map((item) => (item.id === version.id ? { ...item, estado: 'PUBLICADO' } : item)),
          );
          // La versión que estaba vigente pasa a reemplazada en el servidor.
          this.refreshVersions(blog.id);
        },
        error: () => this.saveError.set('No se pudo publicar la versión. Inténtalo nuevamente.'),
      });
  }

  canReactivateVersion(version: BlogVersion): boolean {
    const blog = this.currentBlog();
    const isAuthor = isBlogAuthor(blog, this.auth.user()?.id);
    return isVersionReplaced(version) && (isAuthor || this.auth.hasPermission(BLOG_PERMISSIONS.publish));
  }

  /**
   * Intercambia estado con la versión vigente y copia su contenido al blog —
   * cambia título/contenido/PDF/etiquetas/medios por completo, así que en vez
   * de parchear el estado local se vuelve a cargar todo desde el servidor.
   */
  reactivateVersion(version: BlogVersion): void {
    const blog = this.currentBlog();
    if (!blog || !this.canReactivateVersion(version) || this.reactivatingVersionId() !== null) return;

    this.reactivatingVersionId.set(version.id);
    this.blogsApi
      .reactivateVersion(blog.id, version.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.reactivatingVersionId.set(null)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.saveError.set(response.message || 'No se pudo reactivar la versión.');
            return;
          }
          this.toast.success('La versión fue reactivada.');
          this.loadForRoute(this.route.snapshot.paramMap);
        },
        error: () => this.saveError.set('No se pudo reactivar la versión. Inténtalo nuevamente.'),
      });
  }

  /**
   * `PATCH /blogs/{id}/destino`: reemplaza áreas/cargos destino y la visibilidad
   * sin crear versión ni tocar el contenido — por eso va separado del guardado principal.
   */
  saveDestinations(): void {
    const id = this.blogId();
    if (id === null || this.savingDestinations() || !this.canEditContent()) return;

    const areaIds = [...this.destinationAreaIds()];
    const cargoIds = [...this.destinationCargoIds()];
    const visibilidad = this.form.controls.visibilidad.value;
    this.savingDestinations.set(true);
    this.destinationsError.set(null);
    this.blogsApi
      .updateDestinations(id, { areaDestinoIds: areaIds, cargoDestinoIds: cargoIds, visibilidad })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingDestinations.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.destinationsError.set(response.message || 'No se pudieron actualizar los destinos.');
            return;
          }
          this.savedAreaDestinations.set(
            this.areas()
              .filter((area) => areaIds.includes(area.id))
              .map((area) => ({ id: area.id, nombre: area.nombre })),
          );
          this.savedCargoDestinations.set(
            this.cargos()
              .filter((cargo) => cargoIds.includes(cargo.id))
              .map((cargo) => ({ id: cargo.id, areaId: cargo.areaId, nombre: cargo.nombre })),
          );
          // Ya persistida: que no cuente como cambio pendiente del guardado principal.
          if (this.form.controls.visibilidad.value === visibilidad) {
            this.form.controls.visibilidad.markAsPristine();
          }
          this.toast.success('Visibilidad y destinos actualizados.');
        },
        error: () =>
          this.destinationsError.set('No se pudieron actualizar los destinos. Inténtalo nuevamente.'),
      });
  }

  private async loadDestinationCatalogs(): Promise<void> {
    this.loadingDestinations.set(true);
    this.areas.set([]);
    this.cargos.set([]);
    try {
      const areas = (await this.organizationCatalog.listAreas()).filter((area) => area.activo);
      const cargoGroups = await Promise.all(
        areas.map((area) => this.organizationCatalog.listCargos(area.id)),
      );
      this.areas.set(areas);
      this.cargos.set(
        cargoGroups.flat().filter((cargo) => cargo.activo && areas.some((area) => area.id === cargo.areaId)),
      );
    } catch (error: unknown) {
      this.loadError.set(
        error instanceof Error ? error.message : 'No se pudieron cargar las áreas y cargos destino.',
      );
    } finally {
      this.loadingDestinations.set(false);
    }
  }

  /** `blog-reader` acepta un ID numérico como respaldo del slug (ver `tryFallbackById`). */
  private navigateToReader(id: number): void {
    void this.router.navigate([this.blogsBasePath, id], { replaceUrl: true });
  }

  /** Regresa a la página desde donde se entró al editor (lista, lector, etc.). */
  goBack(): void {
    this.navigationHistory.back(this.backFallback());
  }

  /** Sin página de origen (enlace directo): la lista de la sección del documento. */
  private backFallback(): string {
    const category = this.category();
    if (category !== 'BLOG' && this.blogsBasePath === '/dashboard/blogs') {
      return `/dashboard/${category.toLowerCase()}`;
    }
    return this.blogsBasePath;
  }

  private get blogsBasePath(): string {
    return this.router.url.startsWith('/dashboard/blogs') ? '/dashboard/blogs' : '/blogs';
  }
}
