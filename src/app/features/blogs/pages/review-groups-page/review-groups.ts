import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AdminUsersApi } from '@/features/dashboard/services/admin-users.api';
import type { ManagedUser } from '@/features/dashboard/models/admin.models';
import { finalize } from 'rxjs';
import {
    AppAvatarComponent,
    AppBadgeComponent,
    AppButtonComponent,
    AppInputComponent,
    AppMenuComponent,
    AppMenuTriggerDirective,
    ConfirmService,
    ToastService,
} from '@shared/ui';
import type { MenuItem } from '@shared/ui';
import type { ReviewGroup } from '../../models/blog.models';
import { ReviewGroupsApi } from '../../services/review-groups.api';
import {
    REVIEW_GROUP_SHEET_TITLE_ID,
    ReviewGroupMembersSheetComponent,
    ReviewGroupMembersSheetData,
} from './review-group-members-sheet';
import { getReviewGroupError, reviewUserLabel } from './review-groups.utils';

type GroupFilter = 'todos' | 'activos' | 'inactivos' | 'sin-revisores';

/** Cuántos revisores se muestran como avatar antes de resumir en "+N". */
const VISIBLE_MEMBERS = 3;

@Component({
    selector: 'app-review-groups',
    imports: [
        // FormsModule aporta NgForm para el <form> de renombrar (sin [formGroup]).
        FormsModule,
        ReactiveFormsModule,
        RouterLink,
        MatIconModule,
        AppAvatarComponent,
        AppBadgeComponent,
        AppButtonComponent,
        AppInputComponent,
        AppMenuComponent,
        AppMenuTriggerDirective,
    ],
    templateUrl: './review-groups.html',
    styleUrl: './review-groups.scss',
})
export class ReviewGroupsPage {
    private readonly api = inject(ReviewGroupsApi);
    private readonly usersApi = inject(AdminUsersApi);
    private readonly formBuilder = inject(FormBuilder);
    private readonly dialog = inject(MatDialog);
    private readonly confirm = inject(ConfirmService);
    private readonly toast = inject(ToastService);
    private readonly destroyRef = inject(DestroyRef);

    private readonly document = inject(DOCUMENT);
    private readonly injector = inject(Injector);
    private readonly createPanel = viewChild<ElementRef<HTMLElement>>('createPanel');

    readonly groups = signal<ReviewGroup[]>([]);
    readonly users = signal<ManagedUser[]>([]);
    readonly loading = signal(false);
    readonly loadingUsers = signal(false);
    readonly creating = signal(false);
    /** Grupo con una operación en curso (renombrar o cambiar estado). */
    readonly pendingGroupId = signal<number | null>(null);
    readonly errorMessage = signal('');
    readonly userErrorMessage = signal('');

    readonly search = signal('');
    readonly statusFilter = signal<GroupFilter>('todos');
    readonly createOpen = signal(false);
    readonly editingId = signal<number | null>(null);

    readonly createForm = this.formBuilder.nonNullable.group({
        nombre: ['', [Validators.required, Validators.maxLength(100)]],
    });
    readonly renameControl = new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(100)],
    });

    readonly filters: { value: GroupFilter; label: string }[] = [
        { value: 'todos', label: 'Todos' },
        { value: 'activos', label: 'Activos' },
        { value: 'inactivos', label: 'Inactivos' },
        { value: 'sin-revisores', label: 'Sin revisores' },
    ];

    private readonly usersById = computed(() => new Map(this.users().map((user) => [user.id, user])));

    readonly stats = computed(() => {
        const groups = this.groups();
        return {
            total: groups.length,
            active: groups.filter((group) => group.activo).length,
            empty: groups.filter((group) => group.usuarioIds.length === 0).length,
        };
    });

    readonly filterCounts = computed<Record<GroupFilter, number>>(() => {
        const { total, active, empty } = this.stats();
        return { todos: total, activos: active, inactivos: total - active, 'sin-revisores': empty };
    });

    readonly filteredGroups = computed(() => {
        const term = this.search().trim().toLocaleLowerCase('es');
        const filter = this.statusFilter();
        return this.groups()
            .filter((group) => {
                if (filter === 'activos' && !group.activo) return false;
                if (filter === 'inactivos' && group.activo) return false;
                if (filter === 'sin-revisores' && group.usuarioIds.length > 0) return false;
                if (!term) return true;
                return (
                    group.nombre.toLocaleLowerCase('es').includes(term) ||
                    String(group.id) === term.replace('#', '') ||
                    group.usuarioIds.some((id) => this.userLabel(id).toLocaleLowerCase('es').includes(term))
                );
            })
            .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
    });

    readonly hasFilters = computed(() => this.search().trim() !== '' || this.statusFilter() !== 'todos');

    readonly rowMenuItems: MenuItem[] = [
        {
            label: 'Gestionar revisores',
            icon: 'group',
            command: (group: ReviewGroup) => this.openMembers(group),
        },
        {
            label: 'Renombrar',
            icon: 'edit',
            disabled: () => this.pendingGroupId() !== null,
            command: (group: ReviewGroup) => this.startRename(group),
        },
        { type: 'divider' },
        {
            label: 'Activar grupo',
            icon: 'check_circle',
            color: 'success',
            hidden: (group: ReviewGroup) => group.activo,
            disabled: () => this.pendingGroupId() !== null,
            command: (group: ReviewGroup) => void this.toggleGroup(group),
        },
        {
            label: 'Desactivar grupo',
            icon: 'block',
            color: 'error',
            hidden: (group: ReviewGroup) => !group.activo,
            disabled: () => this.pendingGroupId() !== null,
            command: (group: ReviewGroup) => void this.toggleGroup(group),
        },
    ];

    constructor() {
        this.loadGroups();
        void this.loadUsers();
    }

    loadGroups(): void {
        this.loading.set(true);
        this.errorMessage.set('');
        this.api
            .list()
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.loading.set(false)),
            )
            .subscribe({
                next: (response) => {
                    if (!response.success || !response.data) {
                        this.errorMessage.set(response.message || 'No se pudieron cargar los grupos de revisión.');
                        return;
                    }
                    this.groups.set(response.data);
                },
                error: (error: unknown) =>
                    this.errorMessage.set(getReviewGroupError(error, 'No se pudieron cargar los grupos de revisión.')),
            });
    }

    async loadUsers(): Promise<void> {
        this.loadingUsers.set(true);
        this.userErrorMessage.set('');
        try {
            const users = await this.usersApi.listUsers();
            this.users.set(users.filter((user) => user.activo));
        } catch (error: unknown) {
            this.userErrorMessage.set(getReviewGroupError(error, 'No se pudieron cargar los usuarios activos.'));
        } finally {
            this.loadingUsers.set(false);
        }
    }

    refresh(): void {
        this.loadGroups();
        void this.loadUsers();
    }

    // ---- Filtros ----

    setFilter(filter: GroupFilter): void {
        this.statusFilter.set(filter);
    }

    clearFilters(): void {
        this.search.set('');
        this.statusFilter.set('todos');
    }

    // ---- Crear ----

    toggleCreate(): void {
        const open = !this.createOpen();
        this.createOpen.set(open);
        if (open) {
            // Espera al render para enfocar el campo del nombre.
            afterNextRender(() => this.createPanel()?.nativeElement.querySelector('input')?.focus(), {
                injector: this.injector,
            });
        } else {
            this.createForm.reset();
        }
    }

    createGroup(): void {
        if (this.creating()) return;
        if (this.createForm.invalid || !this.createForm.controls.nombre.value.trim()) {
            this.createForm.markAllAsTouched();
            return;
        }
        const nombre = this.createForm.controls.nombre.value.trim();
        if (this.groups().some((group) => group.nombre.toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es'))) {
            this.createForm.controls.nombre.setErrors({ duplicate: true });
            this.createForm.markAllAsTouched();
            return;
        }

        this.creating.set(true);
        this.errorMessage.set('');
        this.api
            .create(nombre)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.creating.set(false)),
            )
            .subscribe({
                next: (response) => {
                    if (!response.success) {
                        this.errorMessage.set(response.message || 'No se pudo crear el grupo de revisión.');
                        return;
                    }
                    this.createForm.reset();
                    this.createOpen.set(false);
                    this.toast.success('Grupo creado. Agrega sus revisores.');
                    this.loadGroups();
                    // Siguiente paso natural: un grupo vacío no sirve hasta tener integrantes.
                    const created = response.data;
                    if (created?.id) {
                        this.openMembers({ ...created, usuarioIds: created.usuarioIds ?? [] });
                    }
                },
                error: (error: unknown) =>
                    this.errorMessage.set(getReviewGroupError(error, 'No se pudo crear el grupo de revisión.')),
            });
    }

    get createNameError(): string | null {
        const control = this.createForm.controls.nombre;
        if (!control.touched) return null;
        if (control.hasError('required')) return 'Escribe un nombre para el grupo.';
        if (control.hasError('maxlength')) return 'El nombre no debe superar 100 caracteres.';
        if (control.hasError('duplicate')) return 'Ya existe un grupo con ese nombre.';
        return null;
    }

    // ---- Renombrar en línea ----

    startRename(group: ReviewGroup): void {
        this.renameControl.setValue(group.nombre);
        this.renameControl.markAsUntouched();
        this.editingId.set(group.id);
        afterNextRender(
            () => this.document.getElementById(`review-group-rename-${group.id}`)?.querySelector('input')?.select(),
            { injector: this.injector },
        );
    }

    cancelRename(): void {
        this.editingId.set(null);
    }

    get renameError(): string | null {
        const control = this.renameControl;
        if (!control.touched) return null;
        if (control.hasError('required')) return 'El nombre es obligatorio.';
        if (control.hasError('maxlength')) return 'Máximo 100 caracteres.';
        if (control.hasError('duplicate')) return 'Ya existe un grupo con ese nombre.';
        return null;
    }

    saveRename(group: ReviewGroup): void {
        if (this.pendingGroupId() !== null) return;
        const nombre = this.renameControl.value.trim();
        if (!nombre || this.renameControl.invalid) {
            this.renameControl.markAsTouched();
            return;
        }
        if (nombre === group.nombre) {
            this.cancelRename();
            return;
        }
        const lower = nombre.toLocaleLowerCase('es');
        if (this.groups().some((item) => item.id !== group.id && item.nombre.toLocaleLowerCase('es') === lower)) {
            this.renameControl.setErrors({ duplicate: true });
            this.renameControl.markAsTouched();
            return;
        }

        this.pendingGroupId.set(group.id);
        this.errorMessage.set('');
        this.api
            .update({ ...group, nombre })
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.pendingGroupId.set(null)),
            )
            .subscribe({
                next: (response) => {
                    if (!response.success) {
                        this.errorMessage.set(response.message || 'No se pudo renombrar el grupo.');
                        return;
                    }
                    this.editingId.set(null);
                    this.toast.success('Nombre actualizado.');
                    this.loadGroups();
                },
                error: (error: unknown) =>
                    this.errorMessage.set(getReviewGroupError(error, 'No se pudo renombrar el grupo.')),
            });
    }

    // ---- Estado ----

    async toggleGroup(group: ReviewGroup): Promise<void> {
        if (this.pendingGroupId() !== null) return;
        if (group.activo) {
            const confirmed = await this.confirm.ask({
                title: '¿Desactivar grupo?',
                message: `«${group.nombre}» dejará de ofrecerse al crear versiones nuevas. Las versiones que ya lo tienen asignado conservan a sus revisores.`,
                confirmLabel: 'Desactivar',
                color: 'error',
                icon: 'block',
            });
            if (!confirmed) return;
        }

        this.pendingGroupId.set(group.id);
        this.errorMessage.set('');
        this.api
            .update({ ...group, activo: !group.activo })
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.pendingGroupId.set(null)),
            )
            .subscribe({
                next: (response) => {
                    if (!response.success) {
                        this.errorMessage.set(response.message || 'No se pudo cambiar el estado del grupo.');
                        return;
                    }
                    this.toast.success(group.activo ? 'Grupo desactivado.' : 'Grupo activado.');
                    this.loadGroups();
                },
                error: (error: unknown) =>
                    this.errorMessage.set(getReviewGroupError(error, 'No se pudo cambiar el estado del grupo.')),
            });
    }

    // ---- Revisores ----

    openMembers(group: ReviewGroup): void {
        this.editingId.set(null);
        this.dialog.open<ReviewGroupMembersSheetComponent, ReviewGroupMembersSheetData>(
            ReviewGroupMembersSheetComponent,
            {
                data: { group, users: this.users(), onChange: () => this.loadGroups() },
                width: 'min(32rem, 100vw)',
                maxWidth: '100vw',
                height: '100%',
                position: { top: '0', right: '0' },
                panelClass: 'review-group-sheet-panel',
                ariaLabelledBy: REVIEW_GROUP_SHEET_TITLE_ID,
                autoFocus: 'first-tabbable',
            },
        );
    }

    visibleMembers(group: ReviewGroup): number[] {
        return group.usuarioIds.slice(0, VISIBLE_MEMBERS);
    }

    hiddenMemberCount(group: ReviewGroup): number {
        return Math.max(0, group.usuarioIds.length - VISIBLE_MEMBERS);
    }

    memberSummary(group: ReviewGroup): string {
        return group.usuarioIds.map((id) => this.userLabel(id)).join(', ');
    }

    userLabel(userId: number): string {
        return reviewUserLabel(this.usersById().get(userId), userId);
    }

    userPhoto(userId: number): string | null {
        return this.usersById().get(userId)?.fotoPerfilUrl ?? null;
    }
}
