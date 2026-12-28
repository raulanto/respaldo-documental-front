import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { OrganizationCatalogApi } from '@core/services/organization-catalog.api';
import type { Area, Cargo } from '@core/models/organization-catalog.model';
import { AuthStore } from '@core/store/auth.store';
import {
  AppBadgeComponent,
  AppButtonComponent,
  AppInputComponent,
  AppMultiSelectComponent,
  ConfirmService,
  ToastService,
} from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import { finalize, type Observable } from 'rxjs';
import {
  blogApprovalColor,
  blogApprovalLabel,
  blogCategoryLabel,
  blogFollowsApprovalFlow,
  isBlogAuthor,
  isOpenToActiveUsersWithoutDestination,
} from '../../models/blog.models';
import type {
  BlogApiResponse,
  BlogSummary,
  BlogVersion,
  BlogVisibility,
  BlogVisits,
} from '../../models/blog.models';
import { BLOG_PERMISSIONS } from '../../models/blog-permissions';
import {
  hasUserValidated,
  isVersionDraft,
  isVersionPending,
  isVersionReplaced,
  isVersionValidated,
  reviewerProgress,
  versionStateColor,
  versionDisplayName,
  versionStateLabel,
} from '../../models/version-review.utils';
import { BlogsApi } from '../../services/blogs.api';
import { BlogVisibilitySelectComponent } from '../visibility-select/visibility-select';
import { UserDirectoryService } from '@core/services/user-directory.service';
import { getErrorMessage } from '@core/utils/http-error.utils';

export type BlogDetailsTab = 'versiones' | 'vistas' | 'destinos';

export interface BlogDetailsSheetData {
  blog: BlogSummary;
  tab: BlogDetailsTab;
  /** `/blogs` o `/dashboard/blogs`, según desde dónde se abrió. */
  basePath: string;
  /** Se llama tras un cambio guardado, para que la lista se actualice sin esperar a cerrar el panel. */
  onChange: () => void;
}

interface SheetTab {
  key: BlogDetailsTab;
  label: string;
  icon: string;
}

export const BLOG_DETAILS_SHEET_TITLE_ID = 'blog-details-sheet-title';

function sameIds(left: readonly number[], right: readonly number[]): boolean {
  if (left.length !== right.length) return false;
  const sorted = [...right].sort((a, b) => a - b);
  return [...left].sort((a, b) => a - b).every((id, index) => id === sorted[index]);
}

/**
 * Panel lateral de un contenido de la lista: historial de versiones, detalle de
 * vistas y cambio de visibilidad/destinos, sin salir de la tabla.
 */
@Component({
  selector: 'app-blog-details-sheet',
  imports: [
    DatePipe,
    NgTemplateOutlet,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    MatDialogModule,
    MatIconModule,
    MatTabsModule,
    AppBadgeComponent,
    AppButtonComponent,
    AppInputComponent,
    AppMultiSelectComponent,
    BlogVisibilitySelectComponent,
  ],
  templateUrl: './blog-details-sheet.html',
  styleUrl: './blog-details-sheet.scss',
  // Las pestañas de Material necesitan ocupar el alto del panel; los selectores van prefijados.
  encapsulation: ViewEncapsulation.None,
  host: { class: 'blog-details-sheet' },
})
export class BlogDetailsSheetComponent {
  private readonly data = inject<BlogDetailsSheetData>(MAT_DIALOG_DATA);
  private readonly blogsApi = inject(BlogsApi);
  /** Nombres de usuario a partir de su ID (revisores, vistas, acuses, autor). */
  readonly users = inject(UserDirectoryService);
  private readonly catalog = inject(OrganizationCatalogApi);
  private readonly auth = inject(AuthStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  readonly dialogRef = inject<MatDialogRef<BlogDetailsSheetComponent>>(MatDialogRef);

  readonly titleId = BLOG_DETAILS_SHEET_TITLE_ID;
  readonly blog = this.data.blog;
  readonly categoryLabel = blogCategoryLabel(this.blog.categoria);
  readonly approvalLabel = blogApprovalLabel(this.blog);
  readonly approvalColor = blogApprovalColor(this.blog);
  readonly stateLabel = versionStateLabel;
  readonly stateColor = versionStateColor;
  readonly reviewerProgress = reviewerProgress;
  readonly versionName = versionDisplayName;
  readonly isDraft = isVersionDraft;

  private readonly userId = this.auth.user()?.id ?? null;
  private readonly isAuthor = isBlogAuthor(this.blog, this.userId);
  readonly canEdit = this.isAuthor || this.auth.hasPermission(BLOG_PERMISSIONS.edit);
  private readonly canPublish = this.isAuthor || this.auth.hasPermission(BLOG_PERMISSIONS.publish);
  readonly canViewVisitDetail = this.auth.hasPermission(BLOG_PERMISSIONS.viewVisitDetail);
  /** Número de versión, borrador desde otra versión y envío de borradores: autor o `documentos.versiones.editar`. */
  readonly canManageVersions = this.isAuthor || this.auth.hasPermission(BLOG_PERMISSIONS.versionsEdit);
  /** Eliminar versiones: autor o `documentos.versiones.eliminar` (nunca la publicada vigente). */
  readonly canDeleteVersions = this.isAuthor || this.auth.hasPermission(BLOG_PERMISSIONS.versionsDelete);
  readonly supportsAudience = this.blog.categoria !== 'BLOG';
  readonly editorLink = [this.data.basePath, this.blog.id, 'editar'];

  readonly tabs: SheetTab[] = availableBlogDetailsTabs(this.blog, this.auth).map((key) => ({
    key,
    ...TAB_LABELS[key],
  }));
  readonly selectedIndex = signal(
    Math.max(0, this.tabs.findIndex((tab) => tab.key === this.data.tab)),
  );

  // ---- Versiones ----
  readonly versions = signal<BlogVersion[] | null>(null);
  readonly versionsLoading = signal(false);
  readonly versionsError = signal('');
  readonly versionActionId = signal<number | null>(null);
  /** Versión cuyo número se está editando en línea. */
  readonly editingLabelId = signal<number | null>(null);
  readonly labelControl = new FormControl('', { nonNullable: true });
  /** Versión cuya descripción de la modificación (control de cambios) se está editando. */
  readonly editingDescriptionId = signal<number | null>(null);
  readonly descriptionControl = new FormControl('', { nonNullable: true });
  readonly hasDraft = computed(() => (this.versions() ?? []).some((version) => isVersionDraft(version)));

  // ---- Vistas ----
  readonly visits = signal<BlogVisits | null>(null);
  readonly visitsLoading = signal(false);
  readonly visitsError = signal('');
  readonly sortedVisits = computed(() =>
    [...(this.visits()?.vistas ?? [])].sort((a, b) => b.ultimaVez.localeCompare(a.ultimaVez)),
  );

  // ---- Visibilidad y destinos ----
  readonly visibilityControl = new FormControl<BlogVisibility>(this.blog.visibilidad, {
    nonNullable: true,
  });
  private readonly visibility = toSignal(this.visibilityControl.valueChanges, {
    initialValue: this.blog.visibilidad,
  });
  private readonly savedAreaIds = this.blog.areasDestino.map((area) => area.id);
  private readonly savedCargoIds = this.blog.cargosDestino.map((cargo) => cargo.id);
  readonly areaIds = signal<number[]>(this.savedAreaIds);
  readonly cargoIds = signal<number[]>(this.savedCargoIds);
  readonly areas = signal<Area[]>([]);
  readonly cargos = signal<Cargo[]>([]);
  readonly catalogLoading = signal(false);
  readonly catalogLoaded = signal(false);
  readonly destinationsError = signal('');
  readonly saving = signal(false);
  readonly openToActiveUsers = isOpenToActiveUsersWithoutDestination(this.blog.categoria);
  readonly areaOptions = computed<SelectOption<number>[]>(() =>
    this.areas().map((area) => ({ value: area.id, label: area.nombre || `Área #${area.id}` })),
  );
  readonly cargoOptions = computed<SelectOption<number>[]>(() => {
    const areaNames = new Map(this.areas().map((area) => [area.id, area.nombre]));
    return this.cargos().map((cargo) => ({
      value: cargo.id,
      label: cargo.nombre || `Cargo #${cargo.id}`,
      description: areaNames.get(cargo.areaId) ? `Área: ${areaNames.get(cargo.areaId)}` : undefined,
    }));
  });
  readonly hasDestinationChanges = computed(
    () =>
      this.visibility() !== this.blog.visibilidad ||
      (this.supportsAudience &&
        (!sameIds(this.areaIds(), this.savedAreaIds) || !sameIds(this.cargoIds(), this.savedCargoIds))),
  );

  constructor() {

    void this.users.ensureLoaded();
    this.selectTab(this.selectedIndex());
  }

  selectTab(index: number): void {
    this.selectedIndex.set(index);
    switch (this.tabs[index]?.key) {
      case 'versiones':
        if (this.versions() === null && !this.versionsLoading()) this.loadVersions();
        break;
      case 'vistas':
        if (this.visits() === null && !this.visitsLoading()) this.loadVisits();
        break;
      case 'destinos':
        if (this.supportsAudience && !this.catalogLoaded() && !this.catalogLoading()) {
          void this.loadCatalog();
        }
        break;
    }
  }

  // ---- Versiones ----

  canReviewVersion(version: BlogVersion): boolean {
    return (
      isVersionPending(version) &&
      version.revisores.some((reviewer) => reviewer.usuarioId === this.userId) &&
      !hasUserValidated(version, this.userId)
    );
  }

  canPublishVersion(version: BlogVersion): boolean {
    return isVersionValidated(version) && this.canPublish;
  }

  canReactivateVersion(version: BlogVersion): boolean {
    return isVersionReplaced(version) && this.canPublish;
  }

  versionNeedsAction(version: BlogVersion): boolean {
    return this.canReviewVersion(version) || this.canPublishVersion(version);
  }

  versionReviewLink(version: BlogVersion): (string | number)[] {
    return [this.data.basePath, 'pendientes-validacion', this.blog.id, 'versiones', version.id];
  }

  loadVersions(): void {
    this.versionsLoading.set(true);
    this.versionsError.set('');
    this.blogsApi
      .listVersions(this.blog.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.versionsLoading.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.versionsError.set(response.message || 'No se pudo cargar el historial de versiones.');
            return;
          }
          this.versions.set([...response.data].sort((left, right) => right.numero - left.numero));
        },
        error: (error: unknown) =>
          this.versionsError.set(getErrorMessage(error, 'No se pudo cargar el historial de versiones.')),
      });
  }

  publishVersion(version: BlogVersion): void {
    if (!this.canPublishVersion(version)) return;
    this.runVersionAction(
      version,
      this.blogsApi.publishVersion(this.blog.id, version.id),
      'Versión publicada.',
      'No se pudo publicar la versión.',
    );
  }

  // ---- Administración de versiones (sin abrir el editor) ----

  canDeleteVersion(version: BlogVersion): boolean {
    return this.canDeleteVersions && version.estado !== 'PUBLICADO';
  }

  canDuplicateVersion(): boolean {
    return this.canManageVersions && !this.hasDraft();
  }

  canSubmitDraft(version: BlogVersion): boolean {
    return this.canManageVersions && isVersionDraft(version);
  }

  startLabelEdit(version: BlogVersion): void {
    this.labelControl.setValue(version.etiqueta ?? `${version.numero}.0.0`);
    this.editingLabelId.set(version.id);
  }

  cancelLabelEdit(): void {
    this.editingLabelId.set(null);
  }

  saveLabel(version: BlogVersion): void {
    const etiqueta = this.labelControl.value.trim();
    if (!etiqueta) {
      this.versionsError.set('Escribe el número de versión, por ejemplo 2.1.0.');
      return;
    }
    if (etiqueta === version.etiqueta) {
      this.editingLabelId.set(null);
      return;
    }
    this.runVersionAction(
      version,
      this.blogsApi.setVersionLabel(this.blog.id, version.id, etiqueta),
      'Número de versión actualizado.',
      'No se pudo cambiar el número de versión.',
      () => this.editingLabelId.set(null),
    );
  }

  /** Texto que se ve en el control de cambios: el editado o, si no hay, los apartados afectados. */
  changeDescription(version: BlogVersion): string {
    if (version.descripcionCambio) return version.descripcionCambio;
    return version.apartadosAfectados.length > 0
      ? `Apartados modificados: ${[...version.apartadosAfectados].sort().join(', ')}.`
      : 'Sin descripción';
  }

  startDescriptionEdit(version: BlogVersion): void {
    this.descriptionControl.setValue(version.descripcionCambio ?? this.changeDescription(version).replace(/^Sin descripción$/, ''));
    this.editingDescriptionId.set(version.id);
  }

  cancelDescriptionEdit(): void {
    this.editingDescriptionId.set(null);
  }

  saveDescription(version: BlogVersion): void {
    const descripcion = this.descriptionControl.value.trim();
    if (descripcion.length > 1000) {
      this.versionsError.set('La descripción puede tener hasta 1000 caracteres.');
      return;
    }
    this.runVersionAction(
      version,
      this.blogsApi.setVersionChangeDescription(this.blog.id, version.id, descripcion || null),
      'Descripción de la modificación actualizada.',
      'No se pudo guardar la descripción.',
      () => this.editingDescriptionId.set(null),
    );
  }

  async duplicateVersion(version: BlogVersion): Promise<void> {
    if (!this.canDuplicateVersion()) return;
    const confirmed = await this.confirm.ask({
      title: `¿Crear un borrador a partir de la ${this.versionName(version).toLowerCase()}?`,
      message:
        'Se copia su contenido, grupo revisor y apartados en un borrador nuevo. No se envía a validación hasta que lo envíes.',
      confirmLabel: 'Crear borrador',
      icon: 'content_copy',
    });
    if (!confirmed) return;
    this.runVersionAction(
      version,
      this.blogsApi.duplicateVersion(this.blog.id, version.id),
      'Borrador creado. Puedes editarlo o enviarlo a validación.',
      'No se pudo crear el borrador.',
    );
  }

  async submitDraft(version: BlogVersion): Promise<void> {
    if (!this.canSubmitDraft(version)) return;
    const confirmed = await this.confirm.ask({
      title: `¿Enviar la ${this.versionName(version).toLowerCase()}?`,
      message:
        'Se enviará al grupo revisor para su validación. Si es una circular sin grupo revisor, se publicará de inmediato.',
      confirmLabel: 'Enviar',
      icon: 'send',
    });
    if (!confirmed) return;
    this.runVersionAction(
      version,
      this.blogsApi.submitVersion(this.blog.id, version.id),
      'Versión enviada.',
      'No se pudo enviar la versión.',
    );
  }

  async deleteVersion(version: BlogVersion): Promise<void> {
    if (!this.canDeleteVersion(version) || this.versionActionId() !== null) return;
    const confirmed = await this.confirm.ask({
      title: `¿Eliminar la ${this.versionName(version).toLowerCase()}?`,
      message: 'Dejará de aparecer en el historial y no podrá validarse, publicarse ni reactivarse.',
      confirmLabel: 'Eliminar',
      color: 'error',
      icon: 'delete',
    });
    if (!confirmed) return;

    this.versionActionId.set(version.id);
    this.versionsError.set('');
    this.blogsApi
      .deleteVersion(this.blog.id, version.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.versionActionId.set(null)),
      )
      .subscribe({
        next: () => {
          this.toast.success('Versión eliminada.');
          this.loadVersions();
          this.data.onChange();
        },
        error: (error: unknown) =>
          this.versionsError.set(getErrorMessage(error, 'No se pudo eliminar la versión.')),
      });
  }

  async reactivateVersion(version: BlogVersion): Promise<void> {
    if (!this.canReactivateVersion(version)) return;
    const confirmed = await this.confirm.ask({
      title: `¿Reactivar la ${this.versionName(version).toLowerCase()}?`,
      message:
        'Su contenido reemplazará al de la versión vigente, que quedará como reemplazada. Puedes revertirlo reactivando la otra versión.',
      confirmLabel: 'Reactivar',
      icon: 'restore',
    });
    if (!confirmed) return;

    this.runVersionAction(
      version,
      this.blogsApi.reactivateVersion(this.blog.id, version.id),
      'Versión reactivada.',
      'No se pudo reactivar la versión.',
    );
  }

  private runVersionAction(
    version: BlogVersion,
    request: Observable<BlogApiResponse<BlogVersion>>,
    successMessage: string,
    errorMessage: string,
    onSuccess?: () => void,
  ): void {
    if (this.versionActionId() !== null) return;

    this.versionActionId.set(version.id);
    this.versionsError.set('');
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.versionActionId.set(null)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.versionsError.set(response.message || errorMessage);
            return;
          }
          this.toast.success(successMessage);
          onSuccess?.();
          // Otras versiones también cambian de estado (la vigente pasa a reemplazada).
          this.loadVersions();
          this.data.onChange();
        },
        error: (error: unknown) => this.versionsError.set(getErrorMessage(error, errorMessage)),
      });
  }

  // ---- Vistas ----

  loadVisits(): void {
    this.visitsLoading.set(true);
    this.visitsError.set('');
    this.blogsApi
      .getVisits(this.blog.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.visitsLoading.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.visitsError.set(response.message || 'No se pudieron cargar las vistas.');
            return;
          }
          this.visits.set(response.data);
        },
        error: (error: unknown) =>
          this.visitsError.set(getErrorMessage(error, 'No se pudieron cargar las vistas.')),
      });
  }

  // ---- Visibilidad y destinos ----

  async loadCatalog(): Promise<void> {
    this.catalogLoading.set(true);
    this.destinationsError.set('');
    try {
      const areas = (await this.catalog.listAreas()).filter((area) => area.activo);
      const cargoGroups = await Promise.all(areas.map((area) => this.catalog.listCargos(area.id)));
      this.areas.set(areas);
      this.cargos.set(
        cargoGroups.flat().filter((cargo) => cargo.activo && areas.some((area) => area.id === cargo.areaId)),
      );
      this.catalogLoaded.set(true);
    } catch (error: unknown) {
      this.destinationsError.set(
        error instanceof Error ? error.message : 'No se pudieron cargar las áreas y cargos destino.',
      );
    } finally {
      this.catalogLoading.set(false);
    }
  }

  /**
   * Documentos: `PATCH /destino` reemplaza visibilidad, áreas y cargos sin crear versión.
   * Blogs: no tienen destinos, solo `PATCH /visibilidad`.
   */
  saveDestinations(): void {
    if (!this.canEdit || this.saving() || !this.hasDestinationChanges()) return;
    if (this.supportsAudience && !this.catalogLoaded()) return;

    const visibilidad = this.visibilityControl.value;
    const request = this.supportsAudience
      ? this.blogsApi.updateDestinations(this.blog.id, {
          areaDestinoIds: [...this.areaIds()],
          cargoDestinoIds: [...this.cargoIds()],
          visibilidad,
        })
      : this.blogsApi.updateVisibility(this.blog.id, visibilidad);

    this.saving.set(true);
    this.destinationsError.set('');
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.destinationsError.set(response.message || 'No se pudieron guardar los cambios.');
            return;
          }
          this.toast.success(
            this.supportsAudience ? 'Visibilidad y destinos actualizados.' : 'Visibilidad actualizada.',
          );
          this.data.onChange();
          this.dialogRef.close();
        },
        error: (error: unknown) =>
          this.destinationsError.set(getErrorMessage(error, 'No se pudieron guardar los cambios.')),
      });
  }
}

const TAB_LABELS: Record<BlogDetailsTab, Omit<SheetTab, 'key'>> = {
  versiones: { label: 'Versiones', icon: 'history' },
  vistas: { label: 'Vistas', icon: 'visibility' },
  destinos: { label: 'Visibilidad y destinos', icon: 'tune' },
};

/**
 * Pestañas a las que el usuario tiene acceso para un contenido. La lista usa esta
 * misma regla para mostrar u ocultar los accesos directos de cada fila.
 * - Versiones: solo documentos con flujo de aprobación.
 * - Vistas: `GET /vistas` exige ser autor o tener `blogs.ver-todos`.
 * - Destinos: autor o `blogs.editar`, igual que en el editor.
 */
export function availableBlogDetailsTabs(
  blog: BlogSummary,
  auth: Pick<AuthStore, 'user' | 'hasPermission'>,
): BlogDetailsTab[] {
  const isAuthor = isBlogAuthor(blog, auth.user()?.id);
  const tabs: BlogDetailsTab[] = [];
  if (blogFollowsApprovalFlow(blog)) tabs.push('versiones');
  if (isAuthor || auth.hasPermission(BLOG_PERMISSIONS.viewAll)) tabs.push('vistas');
  if (isAuthor || auth.hasPermission(BLOG_PERMISSIONS.edit)) tabs.push('destinos');
  return tabs;
}
