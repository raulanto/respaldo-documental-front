import { DatePipe, DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Clipboard } from '@angular/cdk/clipboard';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { AuthStore } from '@core/store/auth.store';
import {
  AppAutocompleteComponent,
  AppButtonComponent,
  AppDatepickerComponent,
  AppInputComponent,
  AppSelectComponent,
} from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import { ConfirmService } from '@shared/ui';
import { ToastService } from '@shared/ui';
import { finalize } from 'rxjs';
import type { UserSummary } from '@core/models/auth.model';
import type {
  BlogInvitation,
  BlogLink,
  BlogVisibility,
  CreateBlogInvitationRequest,
  CreateBlogLinkRequest,
} from '@/features/blogs/models/blog.models';
import { BLOG_PERMISSIONS } from '@/features/blogs/models/blog-permissions';
import { BlogsApi } from '@/features/blogs/services/blogs.api';
import { ShareApi } from '@/features/blogs/services/share.api';
import { BlogVisibilitySelectComponent } from '@/features/blogs/components/visibility-select/visibility-select';
import { getErrorMessage } from '@core/utils/http-error.utils';

export interface BlogShareDialogData {
  blogId: number;
  visibility: BlogVisibility;
  /**
   * La API permite compartir al autor aunque no tenga `blogs.compartir`; quien abre el diálogo
   * lo indica. Si se omite, solo se revisa el permiso.
   */
  canShare?: boolean;
}

type ShareTab = 'links' | 'invitations' | 'visibility';
type InvitationMethod = 'user' | 'email';
type ExpirationPreset = '1h' | '24h' | '7d' | '30d' | 'custom' | 'none';

function getExpiryAt(date: string | null, time: string): string | null | undefined {
  if (!date) return undefined;
  const parsed = new Date(`${date}T${time || '23:59'}:00`);
  if (!Number.isFinite(parsed.getTime()) || parsed.getTime() <= Date.now()) return undefined;
  return parsed.toISOString();
}

function isExpired(expiry: string | null): boolean {
  if (!expiry) return false;
  const timestamp = Date.parse(expiry);
  return Number.isFinite(timestamp) && timestamp <= Date.now();
}

@Component({
  selector: 'app-blog-share-dialog',
  imports: [
    // FormsModule aporta NgForm: sin él, los <form> sin [formGroup] no emiten (ngSubmit)
    // y el navegador hace un submit nativo que recarga la página.
    FormsModule,
    ReactiveFormsModule,
    DatePipe,
    MatDialogModule,
    MatIconModule,
    AppAutocompleteComponent,
    AppButtonComponent,
    AppDatepickerComponent,
    AppInputComponent,
    AppSelectComponent,
    BlogVisibilitySelectComponent,
  ],
  templateUrl: './share-dialog.html',
  styleUrl: './share-dialog.scss',
})
export class BlogShareDialogComponent implements OnInit {
  private readonly data = inject<BlogShareDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(MatDialogRef<BlogShareDialogComponent>);
  private readonly document = inject(DOCUMENT);
  private readonly formBuilder = inject(FormBuilder);
  private readonly shareApi = inject(ShareApi);
  private readonly blogsApi = inject(BlogsApi);
  private readonly auth = inject(AuthStore);
  private readonly clipboard = inject(Clipboard);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly activeTab = signal<ShareTab>('links');
  readonly invitationMethod = signal<InvitationMethod>('user');
  readonly links = signal<BlogLink[]>([]);
  readonly invitations = signal<BlogInvitation[]>([]);
  readonly users = signal<UserSummary[]>([]);
  readonly loadingLinks = signal(false);
  readonly loadingInvitations = signal(false);
  readonly loadingUsers = signal(false);
  readonly saving = signal(false);
  readonly revokingId = signal<number | null>(null);
  /** Códigos visibles en los listados (`l<id>` enlaces, `i<id>` invitaciones); por defecto ocultos. */
  readonly visibleCodes = signal<ReadonlySet<string>>(new Set());
  readonly actionError = signal('');
  readonly usersError = signal('');
  readonly oneTimeCode = signal<string | null>(null);
  readonly oneTimeUrl = signal<string | null>(null);
  readonly createdInvitation = signal<{
    url: string;
    recipient: string;
    emailSent: boolean;
    code: string | null;
    maxUsos: number | null;
  } | null>(null);
  readonly canShare = computed(
    () => this.data.canShare ?? this.auth.hasPermission(BLOG_PERMISSIONS.share),
  );

  readonly linkForm = this.formBuilder.nonNullable.group({
    expirationPreset: this.formBuilder.nonNullable.control<ExpirationPreset>('24h'),
    maxUsos: '',
    codigo: '',
  });
  readonly linkExpiryDate = new FormControl<string | null>(null);
  readonly linkExpiryTime = new FormControl('23:59', { nonNullable: true });

  readonly inviteUser = new FormControl('', { nonNullable: true });
  readonly inviteEmail = new FormControl('', {
    nonNullable: true,
    validators: [Validators.email],
  });
  readonly inviteCode = new FormControl('', { nonNullable: true });
  readonly inviteMaxUsos = new FormControl('', { nonNullable: true });
  readonly inviteExpiryDate = new FormControl<string | null>(null);
  readonly inviteExpiryTime = new FormControl('23:59', { nonNullable: true });
  readonly visibilityControl = new FormControl<BlogVisibility>(this.data.visibility, {
    nonNullable: true,
  });

  readonly expiryOptions: SelectOption<ExpirationPreset>[] = [
    { value: '1h', label: '1 hora' },
    { value: '24h', label: '24 horas' },
    { value: '7d', label: '7 días' },
    { value: '30d', label: '30 días' },
    { value: 'custom', label: 'Personalizado' },
    { value: 'none', label: 'Sin expiración' },
  ];
  readonly expirationPreset = signal<ExpirationPreset>('24h');
  readonly isCustomExpiry = computed(() => this.expirationPreset() === 'custom');
  readonly userOptions = computed<SelectOption<string>[]>(() =>
    this.users().map((user) => ({
      value: String(user.id),
      label: user.nombreUsuario,
    })),
  );
  readonly minimumDate = new Date();

  constructor() {
    this.linkForm.controls.expirationPreset.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((preset) => this.expirationPreset.set(preset));
  }

  /** Nombre del invitado a partir de la lista de usuarios ya cargada. */
  invitationUserName(usuarioId: number | null): string {
    if (usuarioId === null) return 'Usuario desconocido';
    return this.users().find((user) => user.id === usuarioId)?.nombreUsuario ?? `Usuario #${usuarioId}`;
  }

  ngOnInit(): void {
    if (!this.ensurePermission()) return;
    this.loadLinks();
    this.loadInvitations();
    void this.loadUsers();
  }

  selectTab(tab: ShareTab): void {
    this.activeTab.set(tab);
    this.actionError.set('');
  }

  async createLink(): Promise<void> {
    if (!this.ensurePermission()) return;

    const maxUsesText = this.linkForm.controls.maxUsos.value.trim();
    const maxUsos = maxUsesText ? Number(maxUsesText) : null;
    if (maxUsos !== null && (!Number.isSafeInteger(maxUsos) || maxUsos < 1)) {
      this.actionError.set('El máximo de usos debe ser un número entero mayor que cero.');
      return;
    }

    const expiraEn = this.getLinkExpiration();
    if (expiraEn === undefined) {
      this.actionError.set('Selecciona una fecha y hora futuras para la expiración.');
      return;
    }

    const codigo = this.linkForm.controls.codigo.value.trim() || null;
    const request: CreateBlogLinkRequest = { expiraEn, maxUsos, codigo };
    this.saving.set(true);
    this.actionError.set('');
    this.shareApi
      .createLink(this.data.blogId, request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.actionError.set(response.message || 'No se pudo crear el enlace.');
            return;
          }
          const created = response.data;
          this.oneTimeUrl.set(created.url || this.createShareUrl(created.token));
          this.oneTimeCode.set(created.codigo || codigo);
          this.linkForm.controls.codigo.setValue('');
          this.linkForm.controls.expirationPreset.setValue('24h');
          this.linkExpiryDate.setValue(null);
          this.loadLinks();
          this.toast.success('Enlace creado.');
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudo crear el enlace. Inténtalo nuevamente.')),
      });
  }

  async createInvitation(): Promise<void> {
    if (!this.ensurePermission()) return;

    const expiraEn = this.getInvitationExpiration();
    if (expiraEn === undefined) {
      this.actionError.set('La fecha y hora de expiración deben ser futuras.');
      return;
    }

    const codigo = this.inviteCode.value.trim() || null;
    if (this.invitationMethod() === 'email' && !codigo) {
      this.inviteCode.markAsTouched();
      this.actionError.set('Las invitaciones por correo requieren un código de acceso.');
      return;
    }
    const maxUsosText = this.inviteMaxUsos.value.trim();
    const maxUsos = maxUsosText ? Number(maxUsosText) : null;
    if (maxUsos !== null && (!Number.isSafeInteger(maxUsos) || maxUsos < 1)) {
      this.actionError.set('El máximo de lecturas debe ser un número entero mayor que cero.');
      return;
    }

    let request: CreateBlogInvitationRequest;
    let recipient: string;
    if (this.invitationMethod() === 'user') {
      const usuarioId = Number(this.inviteUser.value);
      if (!Number.isSafeInteger(usuarioId) || usuarioId < 1) {
        this.actionError.set('Selecciona un usuario de la lista.');
        return;
      }
      request = { usuarioId, expiraEn, codigo, maxUsos };
      recipient =
        this.invitationUserName(usuarioId);
    } else {
      const email = this.inviteEmail.value.trim();
      if (!email || this.inviteEmail.invalid) {
        this.inviteEmail.markAsTouched();
        this.actionError.set('Ingresa un correo electrónico válido.');
        return;
      }
      request = { email, expiraEn, codigo, maxUsos };
      recipient = email;
    }

    this.saving.set(true);
    this.actionError.set('');
    this.shareApi
      .createInvitation(this.data.blogId, request)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.actionError.set(response.message || 'No se pudo crear la invitación.');
            return;
          }
          const created = response.data;
          this.createdInvitation.set({
            url: created.url,
            recipient,
            emailSent: created.correoEnviado,
            code: created.codigo,
            maxUsos: created.maxUsos,
          });
          this.inviteUser.setValue('');
          this.inviteEmail.setValue('');
          this.inviteCode.setValue('');
          this.inviteMaxUsos.setValue('');
          this.inviteExpiryDate.setValue(null);
          this.loadInvitations();
          this.toast.success(
            created.correoEnviado ? 'Invitación creada y enviada por correo.' : 'Invitación creada.',
          );
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudo crear la invitación. Inténtalo nuevamente.')),
      });
  }

  saveVisibility(): void {
    if (!this.ensurePermission()) return;
    this.saving.set(true);
    this.actionError.set('');
    this.blogsApi
      .updateVisibility(this.data.blogId, this.visibilityControl.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.actionError.set(response.message || 'No se pudo actualizar la visibilidad.');
            return;
          }
          this.toast.success('Visibilidad actualizada.');
          this.dialogRef.close(this.visibilityControl.value);
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudo actualizar la visibilidad.')),
      });
  }

  async revokeLink(link: BlogLink): Promise<void> {
    if (!this.ensurePermission()) return;
    const confirmed = await this.confirm.ask({
      title: '¿Revocar enlace?',
      message: 'Las personas que lo tengan ya no podrán abrirlo.',
      confirmLabel: 'Revocar',
      color: 'error',
      icon: 'link_off',
    });
    if (!confirmed) return;

    this.revokingId.set(link.id);
    this.shareApi
      .revokeLink(this.data.blogId, link.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.revokingId.set(null)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.actionError.set(response.message || 'No se pudo revocar el enlace.');
            return;
          }
          this.loadLinks();
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudo revocar el enlace.')),
      });
  }

  async revokeInvitation(invitation: BlogInvitation): Promise<void> {
    if (!this.ensurePermission()) return;
    const confirmed = await this.confirm.ask({
      title: '¿Revocar invitación?',
      message: 'La persona invitada dejará de tener acceso a este blog.',
      confirmLabel: 'Revocar',
      color: 'error',
      icon: 'person_remove',
    });
    if (!confirmed) return;

    this.revokingId.set(invitation.id);
    this.shareApi
      .revokeInvitation(this.data.blogId, invitation.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.revokingId.set(null)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success) {
            this.actionError.set(response.message || 'No se pudo revocar la invitación.');
            return;
          }
          this.loadInvitations();
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudo revocar la invitación.')),
      });
  }

  async deleteLink(link: BlogLink): Promise<void> {
    if (!this.ensurePermission()) return;
    const confirmed = await this.confirm.ask({
      title: '¿Eliminar enlace?',
      message: 'El enlace dejará de funcionar y se quitará de la lista. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
      color: 'error',
      icon: 'delete',
    });
    if (!confirmed) return;

    this.revokingId.set(link.id);
    this.shareApi
      .deleteLink(this.data.blogId, link.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.revokingId.set(null)),
      )
      .subscribe({
        next: () => {
          this.links.update((links) => links.filter((item) => item.id !== link.id));
          if (this.oneTimeUrl() === this.linkUrl(link)) {
            this.oneTimeUrl.set(null);
            this.oneTimeCode.set(null);
          }
          this.toast.success('Enlace eliminado.');
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudo eliminar el enlace.')),
      });
  }

  async deleteInvitation(invitation: BlogInvitation): Promise<void> {
    if (!this.ensurePermission()) return;
    const confirmed = await this.confirm.ask({
      title: '¿Eliminar invitación?',
      message:
        'El enlace de la invitación dejará de funcionar y se quitará de la lista. Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
      color: 'error',
      icon: 'delete',
    });
    if (!confirmed) return;

    this.revokingId.set(invitation.id);
    this.shareApi
      .deleteInvitation(this.data.blogId, invitation.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.revokingId.set(null)),
      )
      .subscribe({
        next: () => {
          this.invitations.update((items) => items.filter((item) => item.id !== invitation.id));
          if (this.createdInvitation()?.url === invitation.url) this.createdInvitation.set(null);
          this.toast.success('Invitación eliminada.');
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudo eliminar la invitación.')),
      });
  }

  isCodeVisible(key: string): boolean {
    return this.visibleCodes().has(key);
  }

  toggleCode(key: string): void {
    this.visibleCodes.update((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  copyUrl(url: string): void {
    this.copyText(url, 'enlace');
  }

  copyCode(code: string): void {
    this.copyText(code, 'código');
  }

  clearOneTimeCode(): void {
    this.oneTimeCode.set(null);
  }

  linkUrl(link: BlogLink): string {
    return link.url || this.createShareUrl(link.token);
  }

  /** La invitación todavía abre el contenido (no revocada, vencida ni marcada como expirada). */
  invitationIsUsable(invitation: BlogInvitation): boolean {
    return (
      !invitation.revocada &&
      invitation.estado !== 'EXPIRADA' &&
      !isExpired(invitation.expiraEn) &&
      !(invitation.maxUsos !== null && invitation.usos >= invitation.maxUsos)
    );
  }

  linkStatus(link: BlogLink): string {
    if (link.revocado) return 'Revocado';
    if (isExpired(link.expiraEn)) return 'Expirado';
    if (link.maxUsos !== null && link.usos >= link.maxUsos) return 'Usos agotados';
    return 'Activo';
  }

  invitationStatus(invitation: BlogInvitation): string {
    if (invitation.revocada || invitation.estado === 'REVOCADA') return 'Revocada';
    if (invitation.estado === 'EXPIRADA' || isExpired(invitation.expiraEn)) return 'Expirada';
    if (invitation.maxUsos !== null && invitation.usos >= invitation.maxUsos) return 'Lecturas agotadas';
    return invitation.estado === 'ACEPTADA' ? 'Abierta' : 'Pendiente de abrir';
  }

  private getLinkExpiration(): string | null | undefined {
    const preset = this.expirationPreset();
    if (preset === 'none') return null;
    if (preset === 'custom') {
      return getExpiryAt(this.linkExpiryDate.value, this.linkExpiryTime.value);
    }

    const durations: Record<Exclude<ExpirationPreset, 'custom' | 'none'>, number> = {
      '1h': 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
    };
    return new Date(Date.now() + durations[preset]).toISOString();
  }

  private getInvitationExpiration(): string | null | undefined {
    if (!this.inviteExpiryDate.value) return null;
    return getExpiryAt(this.inviteExpiryDate.value, this.inviteExpiryTime.value);
  }

  /** Respaldo si la API no devolvió `url` (versiones anteriores). */
  private createShareUrl(token: string): string {
    const origin = this.document.defaultView?.location.origin ?? '';
    return `${origin}/blog/compartido/${encodeURIComponent(token)}`;
  }

  private copyText(value: string, label: string): void {
    if (this.clipboard.copy(value)) this.toast.success(`Se copió el ${label}.`);
    else this.toast.error(`No se pudo copiar el ${label}.`);
  }

  private ensurePermission(): boolean {
    if (this.canShare()) return true;
    this.actionError.set('No tienes permiso para compartir este blog.');
    return false;
  }

  private loadLinks(): void {
    this.loadingLinks.set(true);
    this.shareApi
      .listLinks(this.data.blogId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingLinks.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.actionError.set(response.message || 'No se pudieron cargar los enlaces.');
            return;
          }
          this.links.set(response.data);
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudieron cargar los enlaces.')),
      });
  }

  private loadInvitations(): void {
    this.loadingInvitations.set(true);
    this.shareApi
      .listInvitations(this.data.blogId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingInvitations.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.actionError.set(response.message || 'No se pudieron cargar las invitaciones.');
            return;
          }
          this.invitations.set(response.data);
        },
        error: (error: unknown) =>
          this.actionError.set(getErrorMessage(error, 'No se pudieron cargar las invitaciones.')),
      });
  }

  private async loadUsers(): Promise<void> {
    this.loadingUsers.set(true);
    this.usersError.set('');
    try {
      this.users.set(await this.auth.getUsers());
    } catch (error) {
      this.usersError.set(
        getErrorMessage(error, 'No se pudieron cargar los usuarios. Puedes invitar por correo.'),
      );
    } finally {
      this.loadingUsers.set(false);
    }
  }
}
