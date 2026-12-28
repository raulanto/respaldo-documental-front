import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NavigationHistoryService } from '@core/services/navigation-history.service';
import { ADMIN_MANAGEMENT_PERMISSIONS } from '@core/models/auth.model';
import { AuthStore } from '@core/store/auth.store';
import {
    AppButtonComponent,
    AppCardComponent,
    AppInputComponent,
    AppMultiSelectComponent,
    AppSelectComponent,
} from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import { Area, Cargo, CreateManagedUserRequest, Role } from '../../models/admin.models';
import { AdminUsersApi } from '../../services/admin-users.api';
import { generatePassword } from '../../utils/password-generator';
import { getErrorMessage } from '@core/utils/http-error.utils';

function createUserErrorMessage(error: unknown): string {
    const fallback =
        error instanceof HttpErrorResponse && error.status === 409
            ? 'Ya existe un usuario con esos datos.'
            : 'No se pudo crear el usuario.';
    return getErrorMessage(error, fallback);
}

@Component({
    selector: 'app-create-user',
    imports: [
        ReactiveFormsModule,
        AppButtonComponent,
        AppCardComponent,
        AppInputComponent,
        AppMultiSelectComponent,
        AppSelectComponent,
    ],
    templateUrl: './create-user.html',
    styleUrl: './create-user.scss',
})
export class CreateUser implements OnInit {
    private cargoRequestId = 0;

    private readonly formBuilder = inject(FormBuilder);
    private readonly auth = inject(AuthStore);
    private readonly api = inject(AdminUsersApi);
    private readonly navigationHistory = inject(NavigationHistoryService);

    readonly loading = signal(false);
    readonly loadingCatalogs = signal(false);
    readonly loadingCargos = signal(false);
    readonly errorMessage = signal('');
    readonly catalogError = signal('');
    readonly successMessage = signal('');
    readonly passwordCopied = signal(false);
    readonly canViewUsers = this.auth.hasPermission(ADMIN_MANAGEMENT_PERMISSIONS.users);

    goBack(): void {
        this.navigationHistory.back('/dashboard/usuarios');
    }
    readonly canAssignRoles = computed(() =>
        this.auth.hasPermission(ADMIN_MANAGEMENT_PERMISSIONS.userRoles),
    );
    readonly areas = signal<Area[]>([]);
    readonly cargos = signal<Cargo[]>([]);
    readonly roles = signal<Role[]>([]);
    readonly areaOptions = computed<SelectOption<number | null>[]>(() => [
        { value: null, label: 'Sin área' },
        ...this.areas()
            .filter((area) => area.activo)
            .map((area) => ({ value: area.id, label: area.nombre ?? `Área ${area.id}` })),
    ]);
    readonly cargoOptions = computed<SelectOption<number | null>[]>(() => [
        { value: null, label: 'Sin cargo' },
        ...this.cargos()
            .filter((cargo) => cargo.activo)
            .map((cargo) => ({ value: cargo.id, label: cargo.nombre ?? `Cargo ${cargo.id}` })),
    ]);
    readonly roleOptions = computed<SelectOption<number>[]>(() =>
        this.roles()
            .filter((role) => role.activo)
            .map((role) => ({ value: role.id, label: role.nombre ?? `Rol ${role.id}` })),
    );

    readonly form = this.formBuilder.group({
        nombreUsuario: this.formBuilder.nonNullable.control('', [
            Validators.required,
            Validators.maxLength(50),
        ]),
        correo: this.formBuilder.nonNullable.control('', [
            Validators.required,
            Validators.email,
            Validators.maxLength(100),
        ]),
        // Deshabilitado: no editable. getRawValue() lo sigue incluyendo al enviar.
        password: this.formBuilder.nonNullable.control({ value: generatePassword(), disabled: true }),
        areaId: this.formBuilder.control<number | null>(null),
        cargoId: this.formBuilder.control<number | null>(null),
        roleIds: this.formBuilder.nonNullable.control<number[]>([]),
    });

    constructor() {
        this.form.controls.areaId.valueChanges.pipe(takeUntilDestroyed()).subscribe((areaId) => {
            this.form.controls.cargoId.setValue(null);
            this.cargos.set([]);
            if (areaId !== null) void this.loadCargos(areaId);
        });
    }

    ngOnInit(): void {
        void this.loadCatalogs();
    }

    get nombreUsuarioError(): string | null {
        const control = this.form.controls.nombreUsuario;
        if (!control.touched) return null;
        if (control.hasError('required')) return 'El nombre de usuario es requerido.';
        if (control.hasError('maxlength')) return 'El nombre no debe superar 50 caracteres.';
        return null;
    }

    get correoError(): string | null {
        const control = this.form.controls.correo;
        if (!control.touched) return null;
        if (control.hasError('required')) return 'El correo es requerido.';
        if (control.hasError('email')) return 'Ingresa un correo válido.';
        if (control.hasError('maxlength')) return 'El correo no debe superar 100 caracteres.';
        return null;
    }

    regeneratePassword(): void {
        this.form.controls.password.setValue(generatePassword());
        this.passwordCopied.set(false);
    }

    async copyPassword(): Promise<void> {
        try {
            await navigator.clipboard.writeText(this.form.controls.password.value);
            this.passwordCopied.set(true);
        } catch {
            this.errorMessage.set('No se pudo copiar la contraseña al portapapeles.');
        }
    }

    async loadCatalogs(): Promise<void> {
        this.loadingCatalogs.set(true);
        this.catalogError.set('');
        try {
            this.areas.set(await this.api.listAreas());
        } catch (error) {
            this.catalogError.set(createUserErrorMessage(error));
        }

        if (this.canAssignRoles()) {
            try {
                this.roles.set(await this.api.listRoles());
            } catch (error) {
                this.catalogError.update((current) =>
                    [current, createUserErrorMessage(error)].filter(Boolean).join(' '),
                );
            }
        }
        this.loadingCatalogs.set(false);
    }

    async onSubmit(): Promise<void> {
        if (!this.auth.hasPermission(ADMIN_MANAGEMENT_PERMISSIONS.users)) {
            this.errorMessage.set('No tienes permiso para crear usuarios.');
            return;
        }
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }

        const { nombreUsuario, correo, password, areaId, cargoId, roleIds } =
            this.form.getRawValue();
        if (cargoId !== null && areaId === null) {
            this.errorMessage.set('Selecciona un área antes de asignar un cargo.');
            return;
        }
        if (cargoId !== null && !this.cargos().some((cargo) => cargo.id === cargoId)) {
            this.errorMessage.set('El cargo seleccionado no pertenece al área elegida.');
            return;
        }

        this.loading.set(true);
        this.errorMessage.set('');
        this.successMessage.set('');
        const request: CreateManagedUserRequest = {
            nombreUsuario: nombreUsuario.trim(),
            correo: correo.trim(),
            password,
            areaId,
            cargoId,
        };

        try {
            const user = await this.api.createUser(request);
            const selectedRoles = this.roles().filter((role) => roleIds.includes(role.id));
            this.form.reset();
            this.regeneratePassword();
            for (const role of selectedRoles) {
                try {
                    await this.api.assignRoleToUser(user.id, role.id);
                } catch (error) {
                    this.successMessage.set('El usuario se creó correctamente.');
                    this.errorMessage.set(
                        `No se pudo asignar el rol «${role.nombre ?? role.id}»: ${createUserErrorMessage(error)}. Puedes asignarlo desde la lista de usuarios.`,
                    );
                    return;
                }
            }
            this.successMessage.set('El usuario se creó correctamente.');
        } catch (error) {
            this.errorMessage.set(createUserErrorMessage(error));
        } finally {
            this.loading.set(false);
        }
    }

    private async loadCargos(areaId: number): Promise<void> {
        const requestId = ++this.cargoRequestId;
        this.loadingCargos.set(true);
        try {
            const cargos = await this.api.listCargos(areaId);
            if (requestId === this.cargoRequestId && this.form.controls.areaId.value === areaId) {
                this.cargos.set(cargos);
            }
        } catch (error) {
            if (requestId === this.cargoRequestId) this.catalogError.set(createUserErrorMessage(error));
        } finally {
            if (requestId === this.cargoRequestId) this.loadingCargos.set(false);
        }
    }
}
