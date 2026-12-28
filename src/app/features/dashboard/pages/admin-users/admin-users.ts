import {
    Component,
    computed,
    DestroyRef,
    inject,
    OnInit,
    signal,
    TemplateRef,
    viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ADMIN_MANAGEMENT_PERMISSIONS } from '@core/models/auth.model';
import { AuthStore } from '@core/store/auth.store';
import {
    AppAvatarComponent,
    AppBadgeComponent,
    AppButtonComponent,
    AppCardComponent,
    AppInputComponent,
    AppMenuComponent,
    AppMenuTriggerDirective,
    AppMultiSelectComponent,
    AppSelectComponent,
    ConfirmService,
    ToastService,
} from '@shared/ui';
import type { MenuItem, SelectOption } from '@shared/ui';
import {
    Area,
    Cargo,
    CreateCatalogRequest,
    ManagedUser,
    Permission,
    Role,
    UpdateCatalogRequest,
    UpdateRoleRequest,
} from '../../models/admin.models';
import { AdminUsersApi } from '../../services/admin-users.api';
import { generatePassword } from '../../utils/password-generator';
import {
    ChangeUsernameDialogComponent,
    type ChangeUsernameDialogData,
} from '@shared/components/change-username-dialog/change-username-dialog.component';
import { getErrorMessage } from '@core/utils/http-error.utils';

type AdminSection = 'users' | 'organization' | 'roles';
type StatusFilter = 'todos' | 'activos' | 'inactivos';
type PermissionFilter = 'todos' | 'asignados' | 'sin-asignar';

/** Valor del filtro de área que agrupa a los usuarios sin área. */
const NO_AREA = -1;
/** Cuántos roles se listan por usuario en la tabla antes de resumir en "+N". */
const VISIBLE_ROLES = 2;

interface PermissionGroup {
    key: string;
    label: string;
    permissions: Permission[];
    assigned: number;
    total: number;
}

function normalize(value: string | null | undefined): string {
    return (value ?? '')
        .toLocaleLowerCase('es')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

/** "usuarios.roles.editar" → grupo "usuarios". */
function permissionGroupKey(permission: Permission): string {
    const name = permission.nombre ?? '';
    const dot = name.indexOf('.');
    return dot > 0 ? name.slice(0, dot) : 'otros';
}

function capitalize(value: string): string {
    return value ? value.charAt(0).toLocaleUpperCase('es') + value.slice(1) : value;
}

@Component({
    selector: 'app-admin-users',
    imports: [
        FormsModule,
        ReactiveFormsModule,
        RouterLink,
        MatDialogModule,
        MatIconModule,
        AppAvatarComponent,
        AppBadgeComponent,
        AppButtonComponent,
        AppCardComponent,
        AppInputComponent,
        AppMenuComponent,
        AppMenuTriggerDirective,
        AppMultiSelectComponent,
        AppSelectComponent,
    ],
    templateUrl: './admin-users.html',
    styleUrl: './admin-users.scss',
})
export class AdminUsers implements OnInit {
    private organizationCargoRequestId = 0;
    private assignmentCargoRequestId = 0;

    private readonly auth = inject(AuthStore);
    private readonly api = inject(AdminUsersApi);
    private readonly formBuilder = inject(FormBuilder);
    private readonly confirm = inject(ConfirmService);
    private readonly toast = inject(ToastService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly dialog = inject(MatDialog);
    private readonly assignmentTpl = viewChild.required<TemplateRef<unknown>>('assignmentTpl');
    private assignmentDialogRef: MatDialogRef<unknown> | null = null;
    readonly noAreaValue = NO_AREA;

    readonly currentUser = this.auth.user;
    readonly activeSection = signal<AdminSection>('users');
    readonly users = signal<ManagedUser[]>([]);
    readonly areas = signal<Area[]>([]);
    readonly organizationCargos = signal<Cargo[]>([]);
    readonly assignmentCargos = signal<Cargo[]>([]);
    readonly roles = signal<Role[]>([]);
    readonly permissions = signal<Permission[]>([]);
    readonly rolePermissions = signal<Permission[]>([]);
    readonly selectedAreaId = signal<number | null>(null);
    readonly editingAreaId = signal<number | null>(null);
    readonly editingCargoId = signal<number | null>(null);
    readonly selectedRoleId = signal<number | null>(null);
    readonly selectedRole = computed(
        () => this.roles().find((role) => role.id === this.selectedRoleId()) ?? null,
    );
    readonly selectedUser = signal<ManagedUser | null>(null);
    readonly loadingUsers = signal(true);
    readonly loadingAreas = signal(false);
    readonly loadingOrganizationCargos = signal(false);
    readonly loadingAssignmentCargos = signal(false);
    readonly loadingRoles = signal(false);
    readonly loadingPermissions = signal(false);
    readonly pendingUserId = signal<number | null>(null);
    readonly pendingRoleId = signal<number | null>(null);
    readonly savingArea = signal(false);
    readonly savingCargo = signal(false);
    readonly savingRole = signal(false);
    readonly pendingPermissionIds = signal<Set<number>>(new Set());
    readonly usersError = signal('');
    readonly catalogError = signal('');
    readonly organizationError = signal('');
    readonly assignmentError = signal('');
    readonly rolesError = signal('');
    readonly permissionError = signal('');

    readonly canManageUsers = computed(() =>
        this.auth.hasPermission(ADMIN_MANAGEMENT_PERMISSIONS.users),
    );
    readonly canAssignUserRoles = computed(() =>
        this.auth.hasPermission(ADMIN_MANAGEMENT_PERMISSIONS.userRoles),
    );
    readonly canManageAreas = computed(() =>
        this.auth.hasPermission(ADMIN_MANAGEMENT_PERMISSIONS.areas),
    );
    readonly canManageRoles = computed(() =>
        this.auth.hasPermission(ADMIN_MANAGEMENT_PERMISSIONS.roles),
    );
    readonly areaOptions = computed<SelectOption<number | null>[]>(() => [
        { value: null, label: 'Sin área' },
        ...this.areas()
            .filter((area) => area.activo)
            .map((area) => ({ value: area.id, label: area.nombre ?? `Área ${area.id}` })),
    ]);
    readonly assignmentCargoOptions = computed<SelectOption<number | null>[]>(() => [
        { value: null, label: 'Sin cargo' },
        ...this.assignmentCargos()
            .filter((cargo) => cargo.activo)
            .map((cargo) => ({ value: cargo.id, label: cargo.nombre ?? `Cargo ${cargo.id}` })),
    ]);
    readonly roleOptions = computed<SelectOption<number>[]>(() =>
        this.roles()
            .filter((role) => role.activo)
            .map((role) => ({ value: role.id, label: role.nombre ?? `Rol ${role.id}` })),
    );
    // ---- Usuarios: búsqueda y filtros ----
    readonly userSearch = signal('');
    readonly userStatusFilter = signal<StatusFilter>('todos');
    readonly userAreaFilter = signal<number | null>(null);
    readonly statusFilters: { value: StatusFilter; label: string }[] = [
        { value: 'todos', label: 'Todos' },
        { value: 'activos', label: 'Activos' },
        { value: 'inactivos', label: 'Inactivos' },
    ];
    readonly userCounts = computed<Record<StatusFilter, number>>(() => {
        const users = this.users();
        const active = users.filter((user) => user.activo).length;
        return { todos: users.length, activos: active, inactivos: users.length - active };
    });
    readonly userAreaFilterOptions = computed<SelectOption<number | null>[]>(() => [
        { value: null, label: 'Todas las áreas' },
        { value: NO_AREA, label: 'Sin área' },
        ...this.areas().map((area) => ({
            value: area.id,
            label: `${area.nombre ?? `Área ${area.id}`}${area.activo ? '' : ' (inactiva)'}`,
        })),
    ]);
    readonly filteredUsers = computed(() => {
        const term = normalize(this.userSearch().trim());
        const status = this.userStatusFilter();
        const area = this.userAreaFilter();
        return this.users().filter((user) => {
            if (status === 'activos' && !user.activo) return false;
            if (status === 'inactivos' && user.activo) return false;
            if (area === NO_AREA && user.areaId !== null) return false;
            if (area !== null && area !== NO_AREA && user.areaId !== area) return false;
            if (!term) return true;
            return [user.nombreUsuario, user.correo, user.area, user.cargo, `#${user.id}`, String(user.id)]
                .some((value) => normalize(value).includes(term));
        });
    });
    readonly hasUserFilters = computed(
        () =>
            this.userSearch().trim() !== '' ||
            this.userStatusFilter() !== 'todos' ||
            this.userAreaFilter() !== null,
    );

    readonly userMenuItems: MenuItem[] = [
        {
            label: 'Asignaciones',
            icon: 'badge',
            hidden: (user: ManagedUser) => !user.activo,
            command: (user: ManagedUser) => void this.openAssignments(user),
        },
        {
            label: 'Cambiar nombre de usuario',
            icon: 'drive_file_rename_outline',
            disabled: () => this.pendingUserId() !== null,
            command: (user: ManagedUser) => this.openRenameUser(user),
        },
        {
            label: 'Restablecer contraseña',
            icon: 'lock_reset',
            disabled: () => this.pendingUserId() !== null,
            command: (user: ManagedUser) => void this.resetUserPassword(user),
        },
        { type: 'divider' },
        {
            label: 'Desactivar usuario',
            icon: 'person_off',
            color: 'error',
            hidden: (user: ManagedUser) => !user.activo,
            disabled: () => this.pendingUserId() !== null,
            command: (user: ManagedUser) => void this.toggleUserStatus(user),
        },
        {
            label: 'Reactivar usuario',
            icon: 'person_check',
            color: 'success',
            hidden: (user: ManagedUser) => user.activo,
            disabled: () => this.pendingUserId() !== null,
            command: (user: ManagedUser) => void this.toggleUserStatus(user),
        },
    ];

    // ---- Áreas y cargos ----
    readonly areaSearch = signal('');
    readonly areaFormOpen = signal(false);
    readonly cargoFormOpen = signal(false);
    readonly selectedArea = computed(
        () => this.areas().find((area) => area.id === this.selectedAreaId()) ?? null,
    );
    readonly filteredAreas = computed(() => {
        const term = normalize(this.areaSearch().trim());
        return [...this.areas()]
            .filter((area) => !term || [area.nombre, area.descripcion].some((v) => normalize(v).includes(term)))
            .sort((a, b) => Number(b.activo) - Number(a.activo) || (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'));
    });
    /** Usuarios por área (para mostrar cuántos hay en cada una). */
    readonly usersByArea = computed(() => {
        const counts = new Map<number, number>();
        for (const user of this.users()) {
            if (user.areaId !== null) counts.set(user.areaId, (counts.get(user.areaId) ?? 0) + 1);
        }
        return counts;
    });
    readonly usersByCargo = computed(() => {
        const counts = new Map<number, number>();
        for (const user of this.users()) {
            if (user.cargoId !== null) counts.set(user.cargoId, (counts.get(user.cargoId) ?? 0) + 1);
        }
        return counts;
    });
    readonly sortedCargos = computed(() =>
        [...this.organizationCargos()].sort(
            (a, b) => Number(b.activo) - Number(a.activo) || (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'),
        ),
    );

    readonly areaMenuItems: MenuItem[] = [
        { label: 'Editar', icon: 'edit', command: (area: Area) => this.startEditArea(area) },
        {
            label: 'Desactivar',
            icon: 'folder_off',
            color: 'error',
            command: (area: Area) => void this.deactivateArea(area),
        },
    ];
    readonly cargoMenuItems: MenuItem[] = [
        { label: 'Editar', icon: 'edit', command: (cargo: Cargo) => this.startEditCargo(cargo) },
        {
            label: 'Desactivar',
            icon: 'work_off',
            color: 'error',
            command: (cargo: Cargo) => void this.deactivateCargo(cargo),
        },
    ];

    // ---- Roles y permisos ----
    readonly roleSearch = signal('');
    readonly roleFormOpen = signal(false);
    readonly permissionSearch = signal('');
    readonly permissionFilter = signal<PermissionFilter>('todos');
    readonly permissionFilters: { value: PermissionFilter; label: string }[] = [
        { value: 'todos', label: 'Todos' },
        { value: 'asignados', label: 'Asignados' },
        { value: 'sin-asignar', label: 'Sin asignar' },
    ];
    readonly filteredRoles = computed(() => {
        const term = normalize(this.roleSearch().trim());
        return [...this.roles()]
            .filter((role) => !term || [role.nombre, role.descripcion].some((v) => normalize(v).includes(term)))
            .sort((a, b) => Number(b.activo) - Number(a.activo) || (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'));
    });
    /** Usuarios por rol (solo los que vienen en la lista de usuarios). */
    readonly usersByRole = computed(() => {
        const counts = new Map<number, number>();
        for (const user of this.users()) {
            for (const role of user.roles ?? []) counts.set(role.id, (counts.get(role.id) ?? 0) + 1);
        }
        return counts;
    });
    private readonly rolePermissionIds = computed(() => new Set(this.rolePermissions().map((p) => p.id)));
    readonly permissionGroups = computed<PermissionGroup[]>(() => {
        const assignedIds = this.rolePermissionIds();
        const term = normalize(this.permissionSearch().trim());
        const filter = this.permissionFilter();
        const groups = new Map<string, Permission[]>();
        for (const permission of this.permissions()) {
            const key = permissionGroupKey(permission);
            groups.set(key, [...(groups.get(key) ?? []), permission]);
        }
        return [...groups.entries()]
            .map(([key, all]) => {
                const visible = all
                    .filter((permission) => {
                        const assigned = assignedIds.has(permission.id);
                        if (filter === 'asignados' && !assigned) return false;
                        if (filter === 'sin-asignar' && assigned) return false;
                        if (!term) return true;
                        return [permission.nombre, permission.descripcion].some((v) => normalize(v).includes(term));
                    })
                    .sort((a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'));
                return {
                    key,
                    label: capitalize(key),
                    permissions: visible,
                    assigned: all.filter((permission) => assignedIds.has(permission.id)).length,
                    total: all.length,
                };
            })
            .filter((group) => group.permissions.length > 0)
            .sort((a, b) => a.label.localeCompare(b.label, 'es'));
    });
    readonly assignedPermissionCount = computed(() => this.rolePermissionIds().size);

    readonly areaForm = this.formBuilder.nonNullable.group({
        nombre: ['', [Validators.required, Validators.maxLength(100)]],
        descripcion: ['', Validators.maxLength(250)],
    });
    readonly cargoForm = this.formBuilder.nonNullable.group({
        nombre: ['', [Validators.required, Validators.maxLength(100)]],
        descripcion: ['', Validators.maxLength(250)],
    });
    readonly roleForm = this.formBuilder.nonNullable.group({
        nombre: ['', [Validators.required, Validators.maxLength(100)]],
        descripcion: ['', Validators.maxLength(250)],
    });
    readonly assignmentForm = this.formBuilder.group({
        areaId: this.formBuilder.control<number | null>(null),
        cargoId: this.formBuilder.control<number | null>(null),
        roleIds: this.formBuilder.nonNullable.control<number[]>([]),
    });

    constructor() {
        this.assignmentForm.controls.areaId.valueChanges
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((areaId) => {
                this.assignmentForm.controls.cargoId.setValue(null);
                this.assignmentCargos.set([]);
                if (areaId !== null) void this.loadAssignmentCargos(areaId);
            });
    }

    ngOnInit(): void {
        if (!this.canManageUsers()) {
            this.activeSection.set(this.canManageAreas() ? 'organization' : 'roles');
        }
        void this.loadInitialData();
    }

    get areaNameError(): string | null {
        const control = this.areaForm.controls.nombre;
        if (!control.touched) return null;
        if (control.hasError('required')) return 'El nombre del área es requerido.';
        if (control.hasError('maxlength')) return 'El nombre no debe superar 100 caracteres.';
        return null;
    }

    get cargoNameError(): string | null {
        const control = this.cargoForm.controls.nombre;
        if (!control.touched) return null;
        if (control.hasError('required')) return 'El nombre del cargo es requerido.';
        if (control.hasError('maxlength')) return 'El nombre no debe superar 100 caracteres.';
        return null;
    }

    get roleNameError(): string | null {
        const control = this.roleForm.controls.nombre;
        if (!control.touched) return null;
        if (control.hasError('required')) return 'El nombre del rol es requerido.';
        if (control.hasError('maxlength')) return 'El nombre no debe superar 100 caracteres.';
        return null;
    }

    async loadInitialData(): Promise<void> {
        const requests: Promise<void>[] = [this.loadAreas()];
        if (this.canManageUsers()) requests.push(this.loadUsers());
        if (this.canAssignUserRoles() || this.canManageRoles()) requests.push(this.loadRoles());
        if (this.canManageRoles()) requests.push(this.loadPermissions());
        await Promise.all(requests);
    }

    async loadUsers(): Promise<void> {
        this.loadingUsers.set(true);
        this.usersError.set('');
        try {
            this.users.set(await this.api.listUsers());
        } catch (error) {
            this.usersError.set(getErrorMessage(error, 'No se pudieron cargar los usuarios.'));
        } finally {
            this.loadingUsers.set(false);
        }
    }

    async loadAreas(): Promise<void> {
        this.loadingAreas.set(true);
        this.catalogError.set('');
        try {
            this.areas.set(await this.api.listAreas());
        } catch (error) {
            this.catalogError.set(getErrorMessage(error, 'No se pudieron cargar las áreas.'));
        } finally {
            this.loadingAreas.set(false);
        }
    }

    async loadRoles(): Promise<void> {
        this.loadingRoles.set(true);
        this.rolesError.set('');
        try {
            this.roles.set(await this.api.listRoles());
        } catch (error) {
            this.rolesError.set(getErrorMessage(error, 'No se pudieron cargar los roles.'));
        } finally {
            this.loadingRoles.set(false);
        }
    }

    async loadPermissions(): Promise<void> {
        this.loadingPermissions.set(true);
        this.permissionError.set('');
        try {
            this.permissions.set(await this.api.listPermissions());
        } catch (error) {
            this.permissionError.set(getErrorMessage(error, 'No se pudieron cargar los permisos.'));
        } finally {
            this.loadingPermissions.set(false);
        }
    }

    async selectOrganizationArea(areaId: number | null): Promise<void> {
        const requestId = ++this.organizationCargoRequestId;
        this.selectedAreaId.set(areaId);
        this.cancelEditCargo();
        this.organizationCargos.set([]);
        this.organizationError.set('');
        if (areaId === null) {
            this.loadingOrganizationCargos.set(false);
            return;
        }

        this.loadingOrganizationCargos.set(true);
        try {
            const cargos = await this.api.listCargos(areaId);
            if (requestId === this.organizationCargoRequestId) this.organizationCargos.set(cargos);
        } catch (error) {
            if (requestId === this.organizationCargoRequestId) {
                this.organizationError.set(
                    getErrorMessage(error, 'No se pudieron cargar los cargos.'),
                );
            }
        } finally {
            if (requestId === this.organizationCargoRequestId)
                this.loadingOrganizationCargos.set(false);
        }
    }

    /** Abre el panel lateral de asignaciones (área, cargo y roles) del usuario. */
    async openAssignments(user: ManagedUser): Promise<void> {
        if (!user.activo) return;
        this.assignmentDialogRef?.close();
        const ref = this.dialog.open(this.assignmentTpl(), {
            width: 'min(32rem, 100vw)',
            maxWidth: '100vw',
            height: '100%',
            position: { top: '0', right: '0' },
            panelClass: 'admin-users-sheet-panel',
            ariaLabelledBy: 'user-assignments-title',
            autoFocus: 'first-tabbable',
        });
        this.assignmentDialogRef = ref;
        ref.afterClosed()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => {
                if (this.assignmentDialogRef === ref) {
                    this.assignmentDialogRef = null;
                    this.selectedUser.set(null);
                }
            });
        await this.selectUser(user);
    }

    closeAssignments(): void {
        this.assignmentDialogRef?.close();
    }

    clearUserFilters(): void {
        this.userSearch.set('');
        this.userStatusFilter.set('todos');
        this.userAreaFilter.set(null);
    }

    visibleRoles(user: ManagedUser) {
        return (user.roles ?? []).slice(0, VISIBLE_ROLES);
    }

    hiddenRoles(user: ManagedUser) {
        return (user.roles ?? []).slice(VISIBLE_ROLES);
    }

    hiddenRolesLabel(user: ManagedUser): string {
        return this.hiddenRoles(user)
            .map((role) => role.nombre || 'Rol sin nombre')
            .join(', ');
    }

    // ---- Formularios de catálogo ----

    openAreaForm(): void {
        this.editingAreaId.set(null);
        this.areaForm.reset();
        this.areaFormOpen.set(true);
    }

    openCargoForm(): void {
        this.editingCargoId.set(null);
        this.cargoForm.reset();
        this.cargoFormOpen.set(true);
    }

    openRoleForm(): void {
        this.roleForm.reset();
        this.roleFormOpen.set(!this.roleFormOpen());
    }

    async selectUser(user: ManagedUser): Promise<void> {
        this.selectedUser.set(user);
        this.assignmentError.set('');
        this.assignmentForm.controls.areaId.setValue(user.areaId, { emitEvent: false });
        this.assignmentForm.controls.cargoId.setValue(null, { emitEvent: false });
        this.assignmentForm.controls.roleIds.setValue(
            (user.roles ?? []).filter((role) => role.activo).map((role) => role.id),
            { emitEvent: false },
        );
        this.assignmentCargos.set([]);
        if (user.areaId !== null) {
            await this.loadAssignmentCargos(user.areaId);
            if (this.selectedUser()?.id === user.id) {
                this.assignmentForm.controls.cargoId.setValue(user.cargoId, { emitEvent: false });
            }
        }
    }

    async saveAssignments(): Promise<void> {
        const user = this.selectedUser();
        if (!user || this.pendingUserId() !== null) return;

        const areaId = this.assignmentForm.controls.areaId.value;
        const cargoId = this.assignmentForm.controls.cargoId.value;
        if (cargoId !== null && areaId === null) {
            this.assignmentError.set('Selecciona un área antes de asignar un cargo.');
            return;
        }
        if (cargoId !== null && !this.assignmentCargos().some((cargo) => cargo.id === cargoId)) {
            this.assignmentError.set('El cargo seleccionado no pertenece al área elegida.');
            return;
        }

        this.pendingUserId.set(user.id);
        this.assignmentError.set('');
        let organizationUpdated = false;
        try {
            await this.api.updateUserOrganization(user.id, { areaId, cargoId });
            organizationUpdated = true;

            if (this.canAssignUserRoles()) {
                const nextRoleIds = new Set(this.assignmentForm.controls.roleIds.value);
                const currentRoles = user.roles ?? [];
                for (const role of currentRoles) {
                    if (!role.activo) nextRoleIds.add(role.id);
                }
                const currentRoleIds = new Set(currentRoles.map((role) => role.id));
                for (const roleId of currentRoleIds) {
                    if (!nextRoleIds.has(roleId))
                        await this.api.removeRoleFromUser(user.id, roleId);
                }
                for (const roleId of nextRoleIds) {
                    if (!currentRoleIds.has(roleId))
                        await this.api.assignRoleToUser(user.id, roleId);
                }
            }

            this.toast.success('Asignaciones actualizadas.');
            this.closeAssignments();
            await this.loadUsers();
        } catch (error) {
            const message = getErrorMessage(error, 'No se pudieron guardar las asignaciones.');
            this.assignmentError.set(
                organizationUpdated
                    ? `Se actualizó el área y cargo, pero el cambio de roles quedó incompleto. Algunos roles podrían haberse actualizado; vuelve a abrir las asignaciones antes de reintentar. ${message}`
                    : message,
            );
            if (organizationUpdated) {
                this.closeAssignments();
                this.toast.error(this.assignmentError());
                await this.loadUsers();
            }
        } finally {
            this.pendingUserId.set(null);
        }
    }

    /** Renombra al usuario con `PUT /usuarios/{id}` conservando correo, estado, área y cargo. */
    openRenameUser(user: ManagedUser): void {
        if (!this.canManageUsers() || this.pendingUserId() !== null) return;
        const data: ChangeUsernameDialogData = {
            currentName: user.nombreUsuario ?? '',
            subject: user.correo ?? undefined,
            save: async (nombreUsuario) => {
                await this.api.updateUser(user.id, {
                    nombreUsuario,
                    correo: user.correo ?? '',
                    activo: user.activo,
                    areaId: user.areaId,
                    cargoId: user.cargoId,
                });
            },
        };
        this.dialog
            .open<ChangeUsernameDialogComponent, ChangeUsernameDialogData, string>(ChangeUsernameDialogComponent, {
                data,
                width: '28rem',
                maxWidth: 'calc(100vw - 1rem)',
                autoFocus: 'first-tabbable',
            })
            .afterClosed()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((nombreUsuario) => {
                if (nombreUsuario === undefined || nombreUsuario === user.nombreUsuario) return;
                void this.loadUsers();
                // Si el admin se renombró a sí mismo, el panel de cuenta debe mostrar el nombre nuevo.
                if (user.id === this.auth.user()?.id) void this.auth.refreshProfileName(nombreUsuario);
            });
    }

    async resetUserPassword(user: ManagedUser): Promise<void> {
        if (!this.canManageUsers() || this.pendingUserId() !== null) return;
        const confirmed = await this.confirm.ask({
            title: '¿Restablecer contraseña?',
            message: `Se generará una contraseña aleatoria nueva para ${user.nombreUsuario ?? 'este usuario'} y la actual dejará de funcionar. La API no obliga a cambiarla al iniciar sesión.`,
            confirmLabel: 'Restablecer',
            color: 'primary',
            icon: 'lock_reset',
        });
        if (!confirmed) return;

        this.pendingUserId.set(user.id);
        try {
            const password = generatePassword();
            await this.api.resetPassword(user.id, password);
            // Permanente (duration 0): es la única vez que se muestra, el admin debe poder copiarla.
            this.toast.success('Contraseña restablecida.', {
                description: `Nueva contraseña de ${user.nombreUsuario ?? 'el usuario'}: ${password}`,
                duration: 0,
                action: {
                    label: 'Copiar',
                    dismiss: false,
                    onClick: () => void this.copyPassword(password),
                },
            });
        } catch (error) {
            this.toast.error(getErrorMessage(error, 'No se pudo restablecer la contraseña.'));
        } finally {
            this.pendingUserId.set(null);
        }
    }

    private async copyPassword(password: string): Promise<void> {
        try {
            await navigator.clipboard.writeText(password);
            this.toast.info('Contraseña copiada al portapapeles.');
        } catch {
            this.toast.error('No se pudo copiar la contraseña. Cópiala manualmente del aviso.');
        }
    }

    async toggleUserStatus(user: ManagedUser): Promise<void> {
        if (!this.canManageUsers() || this.pendingUserId() !== null) return;
        if (user.activo) {
            const confirmed = await this.confirm.ask({
                title: '¿Desactivar usuario?',
                message: `Se desactivará la cuenta de ${user.nombreUsuario ?? 'este usuario'}. Sus registros históricos se conservarán.`,
                confirmLabel: 'Desactivar',
                color: 'error',
                icon: 'person_off',
            });
            if (!confirmed) return;
        }

        this.pendingUserId.set(user.id);
        try {
            if (user.activo) {
                await this.api.deactivateUser(user.id);
            } else {
                await this.api.updateUser(user.id, {
                    nombreUsuario: user.nombreUsuario ?? '',
                    correo: user.correo ?? '',
                    activo: true,
                    areaId: user.areaId,
                    cargoId: user.cargoId,
                });
            }
            this.toast.success(user.activo ? 'Usuario desactivado.' : 'Usuario reactivado.');
            await this.loadUsers();
        } catch (error) {
            this.toast.error(
                getErrorMessage(error, 'No se pudo actualizar el estado del usuario.'),
            );
        } finally {
            this.pendingUserId.set(null);
        }
    }

    startEditArea(area: Area): void {
        if (!this.canManageAreas()) return;
        this.editingAreaId.set(area.id);
        this.areaForm.setValue({ nombre: area.nombre ?? '', descripcion: area.descripcion ?? '' });
        this.areaFormOpen.set(true);
    }

    cancelEditArea(): void {
        this.editingAreaId.set(null);
        this.areaForm.reset();
        this.areaFormOpen.set(false);
    }

    async saveArea(): Promise<void> {
        if (!this.canManageAreas() || this.savingArea()) return;
        if (this.areaForm.invalid) {
            this.areaForm.markAllAsTouched();
            return;
        }
        const editingId = this.editingAreaId();
        const request: CreateCatalogRequest = {
            nombre: this.areaForm.controls.nombre.value.trim(),
            descripcion: this.areaForm.controls.descripcion.value.trim() || null,
        };
        this.savingArea.set(true);
        try {
            if (editingId !== null) {
                await this.api.updateArea(editingId, { ...request, activo: true });
                this.toast.success('Área actualizada.');
            } else {
                await this.api.createArea(request);
                this.toast.success('Área creada.');
            }
            this.cancelEditArea();
            await this.loadAreas();
        } catch (error) {
            this.catalogError.set(
                getErrorMessage(error, editingId !== null ? 'No se pudo actualizar el área.' : 'No se pudo crear el área.'),
            );
        } finally {
            this.savingArea.set(false);
        }
    }

    async deactivateArea(area: Area): Promise<void> {
        const confirmed = await this.confirm.ask({
            title: '¿Desactivar área?',
            message: `Se desactivará «${area.nombre ?? 'esta área'}» sin borrar sus referencias históricas.`,
            confirmLabel: 'Desactivar',
            color: 'error',
            icon: 'folder_off',
        });
        if (!confirmed) return;

        try {
            await this.api.deactivateArea(area.id);
            this.toast.success('Área desactivada.');
            if (this.editingAreaId() === area.id) this.cancelEditArea();
            if (this.selectedAreaId() === area.id) await this.selectOrganizationArea(null);
            await this.loadAreas();
        } catch (error) {
            this.catalogError.set(getErrorMessage(error, 'No se pudo desactivar el área.'));
        }
    }

    startEditCargo(cargo: Cargo): void {
        if (!this.canManageAreas()) return;
        this.editingCargoId.set(cargo.id);
        this.cargoForm.setValue({ nombre: cargo.nombre ?? '', descripcion: cargo.descripcion ?? '' });
        this.cargoFormOpen.set(true);
    }

    cancelEditCargo(): void {
        this.editingCargoId.set(null);
        this.cargoForm.reset();
        this.cargoFormOpen.set(false);
    }

    async saveCargo(): Promise<void> {
        const areaId = this.selectedAreaId();
        if (!this.canManageAreas() || areaId === null || this.savingCargo()) return;
        if (this.cargoForm.invalid) {
            this.cargoForm.markAllAsTouched();
            return;
        }
        const editingId = this.editingCargoId();
        const request: UpdateCatalogRequest | CreateCatalogRequest = {
            nombre: this.cargoForm.controls.nombre.value.trim(),
            descripcion: this.cargoForm.controls.descripcion.value.trim() || null,
        };
        this.savingCargo.set(true);
        try {
            if (editingId !== null) {
                await this.api.updateCargo(areaId, editingId, { ...request, activo: true });
                this.toast.success('Cargo actualizado.');
            } else {
                await this.api.createCargo(areaId, request);
                this.toast.success('Cargo creado.');
            }
            this.cancelEditCargo();
            await this.selectOrganizationArea(areaId);
        } catch (error) {
            this.organizationError.set(
                getErrorMessage(error, editingId !== null ? 'No se pudo actualizar el cargo.' : 'No se pudo crear el cargo.'),
            );
        } finally {
            this.savingCargo.set(false);
        }
    }

    async deactivateCargo(cargo: Cargo): Promise<void> {
        const areaId = this.selectedAreaId();
        if (areaId === null) return;
        const confirmed = await this.confirm.ask({
            title: '¿Desactivar cargo?',
            message: `Se desactivará «${cargo.nombre ?? 'este cargo'}» sin borrar sus referencias históricas.`,
            confirmLabel: 'Desactivar',
            color: 'error',
            icon: 'work_off',
        });
        if (!confirmed) return;

        try {
            await this.api.deactivateCargo(areaId, cargo.id);
            this.toast.success('Cargo desactivado.');
            if (this.editingCargoId() === cargo.id) this.cancelEditCargo();
            await this.selectOrganizationArea(areaId);
        } catch (error) {
            this.organizationError.set(getErrorMessage(error, 'No se pudo desactivar el cargo.'));
        }
    }

    async createRole(): Promise<void> {
        if (!this.canManageRoles() || this.savingRole()) return;
        if (this.roleForm.invalid) {
            this.roleForm.markAllAsTouched();
            return;
        }
        const request = {
            nombre: this.roleForm.controls.nombre.value.trim(),
            descripcion: this.roleForm.controls.descripcion.value.trim() || null,
        };
        this.savingRole.set(true);
        try {
            const created = await this.api.createRole(request);
            this.roleForm.reset();
            this.roleFormOpen.set(false);
            this.toast.success('Rol creado.');
            await this.loadRoles();
            await this.selectRole(created.id);
        } catch (error) {
            this.rolesError.set(getErrorMessage(error, 'No se pudo crear el rol.'));
        } finally {
            this.savingRole.set(false);
        }
    }

    async selectRole(roleId: number): Promise<void> {
        this.selectedRoleId.set(roleId);
        this.permissionFilter.set('todos');
        this.rolePermissions.set([]);
        this.permissionError.set('');
        if (!this.canManageRoles()) return;

        this.loadingPermissions.set(true);
        try {
            this.rolePermissions.set(await this.api.listRolePermissions(roleId));
        } catch (error) {
            this.permissionError.set(
                getErrorMessage(error, 'No se pudieron cargar los permisos del rol.'),
            );
        } finally {
            this.loadingPermissions.set(false);
        }
    }

    hasRolePermission(permissionId: number): boolean {
        return this.rolePermissionIds().has(permissionId);
    }

    async toggleRolePermission(permission: Permission, event: Event): Promise<void> {
        const roleId = this.selectedRoleId();
        const checked = (event.target as HTMLInputElement).checked;
        if (roleId === null || !this.canManageRoles()) return;
        this.pendingPermissionIds.update((ids) => new Set(ids).add(permission.id));
        this.permissionError.set('');
        try {
            if (checked) {
                await this.api.assignPermissionToRole(roleId, permission.id);
            } else {
                await this.api.removePermissionFromRole(roleId, permission.id);
            }
            if (this.selectedRoleId() === roleId) {
                this.rolePermissions.update((current) =>
                    checked
                        ? [...current, permission]
                        : current.filter((item) => item.id !== permission.id),
                );
            }
        } catch (error) {
            let message = getErrorMessage(error, 'No se pudo actualizar el permiso.');
            if (this.selectedRoleId() === roleId) {
                try {
                    this.rolePermissions.set(await this.api.listRolePermissions(roleId));
                } catch (reloadError) {
                    message = `${message} ${getErrorMessage(reloadError, 'No se pudieron recargar los permisos.')}`;
                }
            }
            this.permissionError.set(message);
        } finally {
            this.pendingPermissionIds.update((ids) => {
                const next = new Set(ids);
                next.delete(permission.id);
                return next;
            });
        }
    }

    async toggleRoleStatus(role: Role): Promise<void> {
        if (!this.canManageRoles() || this.pendingRoleId() !== null) return;
        if (role.activo) {
            const confirmed = await this.confirm.ask({
                title: '¿Desactivar rol?',
                message: `Se desactivará «${role.nombre ?? 'este rol'}» sin borrar sus asignaciones.`,
                confirmLabel: 'Desactivar',
                color: 'error',
                icon: 'do_not_disturb_on',
            });
            if (!confirmed) return;
        }
        const request: UpdateRoleRequest = {
            nombre: role.nombre ?? '',
            descripcion: role.descripcion,
            activo: !role.activo,
        };
        this.pendingRoleId.set(role.id);
        try {
            await this.api.updateRole(role.id, request);
            this.toast.success(role.activo ? 'Rol desactivado.' : 'Rol reactivado.');
            await this.loadRoles();
        } catch (error) {
            this.rolesError.set(getErrorMessage(error, 'No se pudo actualizar el rol.'));
        } finally {
            this.pendingRoleId.set(null);
        }
    }

    private async loadAssignmentCargos(areaId: number): Promise<void> {
        const requestId = ++this.assignmentCargoRequestId;
        this.loadingAssignmentCargos.set(true);
        this.assignmentError.set('');
        try {
            const cargos = await this.api.listCargos(areaId);
            if (
                requestId === this.assignmentCargoRequestId &&
                this.assignmentForm.controls.areaId.value === areaId
            ) {
                this.assignmentCargos.set(cargos);
            }
        } catch (error) {
            if (requestId === this.assignmentCargoRequestId) {
                this.assignmentError.set(
                    getErrorMessage(error, 'No se pudieron cargar los cargos del área.'),
                );
            }
        } finally {
            if (requestId === this.assignmentCargoRequestId)
                this.loadingAssignmentCargos.set(false);
        }
    }
}
