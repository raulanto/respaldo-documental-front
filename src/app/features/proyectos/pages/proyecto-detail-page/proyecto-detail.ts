import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Clipboard } from '@angular/cdk/clipboard';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import {
  AppAutocompleteComponent,
  AppBadgeComponent,
  AppButtonComponent,
  AppCardComponent,
  AppDatepickerComponent,
  AppInputComponent,
  AppPageHeaderComponent,
  ConfirmService,
  ToastService,
} from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import { AuthStore } from '@core/store/auth.store';
import { NavigationHistoryService } from '@core/services/navigation-history.service';
import { getErrorMessage } from '@core/utils/http-error.utils';
import { ProyectosApi } from '../../services/proyectos.api';
import { PROYECTO_PERMISSIONS } from '../../models/proyecto-permissions';
import type { Proyecto, ProyectoInvitation, ProyectoLink } from '../../models/proyecto.models';
import type { BadgeColor } from '@shared/ui';
import { BlogsApi } from '@/features/blogs/services/blogs.api';
import {
  blogCategoryLabel,
  blogStateColor,
  blogStateLabel,
  isBlogCategory,
  type BlogState,
  type BlogSummary,
} from '@/features/blogs/models/blog.models';

@Component({
  selector: 'app-proyecto-detail',
  imports: [
    DatePipe,
    RouterLink,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    AppPageHeaderComponent,
    AppCardComponent,
    AppBadgeComponent,
    AppButtonComponent,
    AppInputComponent,
    AppAutocompleteComponent,
    AppDatepickerComponent,
  ],
  templateUrl: './proyecto-detail.html',
  styleUrl: './proyecto-detail.scss',
})
export class ProyectoDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ProyectosApi);
  private readonly blogsApi = inject(BlogsApi);
  private readonly auth = inject(AuthStore);
  private readonly navigationHistory = inject(NavigationHistoryService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly clipboard = inject(Clipboard);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  private readonly id = Number(this.route.snapshot.paramMap.get('id'));

  readonly proyecto = signal<Proyecto | null>(null);
  readonly loading = signal(false);
  readonly notFound = signal(false);
  readonly savingInfo = signal(false);
  readonly editingInfo = signal(false);

  private readonly rawDocumentOptions = signal<SelectOption<number>[]>([]);
  readonly loadingDocumentOptions = signal(false);
  readonly addingDocumentId = signal<number | null>(null);
  readonly removingBlogId = signal<number | null>(null);
  /** Se limpia solo tras cada selección: el buscador no debe quedarse con el valor elegido. */
  readonly selectedDocumentId = signal<number | null>(null);

  readonly links = signal<ProyectoLink[]>([]);
  readonly loadingLinks = signal(false);
  readonly creatingLink = signal(false);
  readonly linkPendingId = signal<number | null>(null);

  readonly invitations = signal<ProyectoInvitation[]>([]);
  readonly loadingInvitations = signal(false);
  readonly creatingInvitation = signal(false);
  readonly invitationPendingId = signal<number | null>(null);

  readonly infoForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(200)]],
    descripcion: ['', [Validators.maxLength(1000)]],
  });

  readonly linkForm = this.fb.nonNullable.group({
    codigo: [''],
    maxUsos: [''],
    expiraEn: this.fb.control<string | null>(null),
  });

  readonly invitationForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    codigo: ['', [Validators.required]],
    maxUsos: [''],
    expiraEn: this.fb.control<string | null>(null),
  });

  readonly canManage = computed(() => {
    const proyecto = this.proyecto();
    if (!proyecto) return false;
    return proyecto.creadoPorId === this.auth.user()?.id || this.auth.hasPermission(PROYECTO_PERMISSIONS.editar);
  });

  readonly canShare = computed(() => {
    const proyecto = this.proyecto();
    if (!proyecto) return false;
    return proyecto.creadoPorId === this.auth.user()?.id || this.auth.hasPermission(PROYECTO_PERMISSIONS.compartir);
  });

  readonly attachedIds = computed(() => new Set(this.proyecto()?.documentos.map((doc) => doc.blogId) ?? []));

  /** Ya adjuntos fuera de la lista: evita agregarlos dos veces y agiliza encontrar el resto. */
  readonly documentOptions = computed(() =>
    this.rawDocumentOptions().filter((option) => !this.attachedIds().has(option.value)),
  );

  readonly categoryLabel = (categoria: string) => (isBlogCategory(categoria) ? blogCategoryLabel(categoria) : categoria);
  readonly estadoLabel = (estado: string) => blogStateLabel(estado as BlogState);
  readonly estadoColor = (estado: string) => blogStateColor(estado as BlogState);

  constructor() {
    this.load();
  }

  private load(): void {
    if (!this.id) {
      this.notFound.set(true);
      return;
    }
    this.loading.set(true);
    this.api
      .getById(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.notFound.set(true);
            return;
          }
          this.proyecto.set(response.data);
          this.infoForm.setValue({
            nombre: response.data.nombre,
            descripcion: response.data.descripcion ?? '',
          });
          if (this.canShare()) {
            this.loadLinks();
            this.loadInvitations();
          }
          if (this.canManage()) this.loadDocumentOptions();
        },
        error: () => this.notFound.set(true),
      });
  }

  goBack(): void {
    this.navigationHistory.back(['/dashboard/proyectos']);
  }

  startEditInfo(): void {
    this.editingInfo.set(true);
  }

  cancelEditInfo(): void {
    const proyecto = this.proyecto();
    if (proyecto) {
      this.infoForm.setValue({ nombre: proyecto.nombre, descripcion: proyecto.descripcion ?? '' });
    }
    this.editingInfo.set(false);
  }

  saveInfo(): void {
    if (this.infoForm.invalid) {
      this.infoForm.markAllAsTouched();
      return;
    }
    this.savingInfo.set(true);
    const value = this.infoForm.getRawValue();
    this.api
      .update(this.id, { nombre: value.nombre.trim(), descripcion: value.descripcion.trim() || null })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.savingInfo.set(false)))
      .subscribe({
        next: () => {
          this.proyecto.update((current) =>
            current ? { ...current, nombre: value.nombre.trim(), descripcion: value.descripcion.trim() || null } : current,
          );
          this.editingInfo.set(false);
          this.toast.success('Proyecto actualizado.');
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo actualizar el proyecto.')),
      });
  }

  async deleteProyecto(): Promise<void> {
    const proyecto = this.proyecto();
    if (!proyecto) return;
    const confirmed = await this.confirm.ask({
      title: '¿Eliminar proyecto?',
      message: `«${proyecto.nombre}» se eliminará. Los documentos adjuntos no se ven afectados.`,
      confirmLabel: 'Eliminar',
      color: 'error',
      icon: 'delete',
    });
    if (!confirmed) return;
    this.api.delete(this.id).subscribe({
      next: () => {
        this.toast.success('Proyecto eliminado.');
        this.router.navigate(['/dashboard/proyectos']);
      },
      error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo eliminar el proyecto.')),
    });
  }

  /** Carga, una vez, los documentos que el usuario ya puede ver (propios + disponibles) para el buscador. */
  private loadDocumentOptions(): void {
    if (this.rawDocumentOptions().length > 0 || this.loadingDocumentOptions()) return;
    this.loadingDocumentOptions.set(true);
    forkJoin([this.blogsApi.listMine({ pageSize: 100 }), this.blogsApi.listAvailable({ pageSize: 100 })])
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loadingDocumentOptions.set(false)))
      .subscribe({
        next: ([mine, available]) => {
          const byId = new Map<number, BlogSummary>();
          for (const blog of [...(mine.data ?? []), ...(available.data ?? [])]) {
            byId.set(blog.id, blog);
          }
          this.rawDocumentOptions.set(
            Array.from(byId.values()).map((blog) => ({
              value: blog.id,
              label: blog.titulo,
              description: `${this.categoryLabel(blog.categoria)} · ${this.estadoLabel(blog.estado)}`,
              icon: 'description',
            })),
          );
        },
        error: () => this.toast.error('No se pudieron cargar los documentos disponibles.'),
      });
  }

  onDocumentPicked(blogId: number | null): void {
    if (blogId === null) return;
    this.addDocument(blogId);
    this.selectedDocumentId.set(null);
  }

  addDocument(blogId: number | null): void {
    if (!blogId || this.attachedIds().has(blogId)) return;
    this.addingDocumentId.set(blogId);
    this.api
      .addDocument(this.id, blogId)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.addingDocumentId.set(null)))
      .subscribe({
        next: (response) => {
          if (response.data) this.proyecto.set(response.data);
          this.toast.success('Documento agregado.');
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo agregar el documento.')),
      });
  }

  async removeDocument(blogId: number, titulo: string): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Quitar documento del proyecto?',
      message: `«${titulo}» se quitará de este proyecto. El documento en sí no se modifica.`,
      confirmLabel: 'Quitar',
      color: 'error',
      icon: 'link_off',
    });
    if (!confirmed) return;

    this.removingBlogId.set(blogId);
    this.api
      .removeDocument(this.id, blogId)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.removingBlogId.set(null)))
      .subscribe({
        next: () => {
          this.proyecto.update((current) =>
            current ? { ...current, documentos: current.documentos.filter((doc) => doc.blogId !== blogId) } : current,
          );
          this.toast.success('Documento quitado.');
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo quitar el documento.')),
      });
  }

  private loadLinks(): void {
    this.loadingLinks.set(true);
    this.api
      .getLinks(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loadingLinks.set(false)))
      .subscribe({
        next: (response) => this.links.set(response.data ?? []),
        error: () => this.toast.error('No se pudieron cargar los enlaces.'),
      });
  }

  createLink(): void {
    if (this.creatingLink()) return;
    const value = this.linkForm.getRawValue();
    const maxUsos = value.maxUsos.trim() ? Number(value.maxUsos) : null;
    this.creatingLink.set(true);
    this.api
      .createLink(this.id, {
        codigo: value.codigo.trim() || null,
        maxUsos,
        expiraEn: value.expiraEn || null,
      })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.creatingLink.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Enlace creado.');
          this.linkForm.reset({ codigo: '', maxUsos: '', expiraEn: null });
          this.loadLinks();
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo crear el enlace.')),
      });
  }

  copyUrl(url: string): void {
    if (this.clipboard.copy(url)) this.toast.success('Se copió el enlace.');
  }

  copyCode(code: string): void {
    if (this.clipboard.copy(code)) this.toast.success('Se copió el código.');
  }

  async revokeLink(link: ProyectoLink): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Revocar enlace?',
      message: 'El enlace dejará de funcionar, pero seguirá en la lista.',
      confirmLabel: 'Revocar',
      color: 'error',
      icon: 'link_off',
    });
    if (!confirmed) return;
    this.linkPendingId.set(link.id);
    this.api
      .revokeLink(this.id, link.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.linkPendingId.set(null)))
      .subscribe({
        next: () => {
          this.links.update((items) => items.map((item) => (item.id === link.id ? { ...item, revocado: true } : item)));
          this.toast.success('Enlace revocado.');
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo revocar el enlace.')),
      });
  }

  async deleteLink(link: ProyectoLink): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Borrar enlace definitivamente?',
      message: 'No se puede deshacer.',
      confirmLabel: 'Borrar',
      color: 'error',
      icon: 'delete_forever',
    });
    if (!confirmed) return;
    this.linkPendingId.set(link.id);
    this.api
      .deleteLink(this.id, link.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.linkPendingId.set(null)))
      .subscribe({
        next: () => {
          this.links.update((items) => items.filter((item) => item.id !== link.id));
          this.toast.success('Enlace borrado.');
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo borrar el enlace.')),
      });
  }

  private loadInvitations(): void {
    this.loadingInvitations.set(true);
    this.api
      .getInvitations(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loadingInvitations.set(false)))
      .subscribe({
        next: (response) => this.invitations.set(response.data ?? []),
        error: () => this.toast.error('No se pudieron cargar las invitaciones.'),
      });
  }

  /** Alternativa a escribirlo a mano: código aleatorio de 10 caracteres (base36, sin separadores). */
  generateInvitationCode(): void {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const code = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
    this.invitationForm.controls.codigo.setValue(code);
  }

  createInvitation(): void {
    if (this.creatingInvitation()) return;
    if (this.invitationForm.invalid) {
      this.invitationForm.markAllAsTouched();
      return;
    }
    const value = this.invitationForm.getRawValue();
    const maxUsos = value.maxUsos.trim() ? Number(value.maxUsos) : null;
    this.creatingInvitation.set(true);
    this.api
      .createInvitation(this.id, {
        email: value.email.trim(),
        codigo: value.codigo.trim(),
        maxUsos,
        expiraEn: value.expiraEn || null,
      })
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.creatingInvitation.set(false)))
      .subscribe({
        next: (response) => {
          this.toast.success(response.message ?? 'Invitación creada.');
          this.invitationForm.reset({ email: '', codigo: '', maxUsos: '', expiraEn: null });
          this.loadInvitations();
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo crear la invitación.')),
      });
  }

  invitationStateLabel(invitation: ProyectoInvitation): string {
    if (invitation.revocada) return 'Revocada';
    switch (invitation.estado) {
      case 'ACEPTADA':
        return 'Aceptada';
      case 'EXPIRADA':
        return 'Expirada';
      default:
        return 'Pendiente';
    }
  }

  invitationStateColor(invitation: ProyectoInvitation): BadgeColor {
    if (invitation.revocada) return 'neutral';
    switch (invitation.estado) {
      case 'ACEPTADA':
        return 'success';
      case 'EXPIRADA':
        return 'error';
      default:
        return 'warning';
    }
  }

  async revokeInvitation(invitation: ProyectoInvitation): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Revocar invitación?',
      message: 'La invitación dejará de funcionar, pero seguirá en la lista.',
      confirmLabel: 'Revocar',
      color: 'error',
      icon: 'link_off',
    });
    if (!confirmed) return;
    this.invitationPendingId.set(invitation.id);
    this.api
      .revokeInvitation(this.id, invitation.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.invitationPendingId.set(null)))
      .subscribe({
        next: () => {
          this.invitations.update((items) =>
            items.map((item) => (item.id === invitation.id ? { ...item, revocada: true } : item)),
          );
          this.toast.success('Invitación revocada.');
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo revocar la invitación.')),
      });
  }

  async deleteInvitation(invitation: ProyectoInvitation): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Borrar invitación definitivamente?',
      message: 'No se puede deshacer.',
      confirmLabel: 'Borrar',
      color: 'error',
      icon: 'delete_forever',
    });
    if (!confirmed) return;
    this.invitationPendingId.set(invitation.id);
    this.api
      .deleteInvitation(this.id, invitation.id)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.invitationPendingId.set(null)))
      .subscribe({
        next: () => {
          this.invitations.update((items) => items.filter((item) => item.id !== invitation.id));
          this.toast.success('Invitación borrada.');
        },
        error: (error) => this.toast.error(getErrorMessage(error, 'No se pudo borrar la invitación.')),
      });
  }
}
