import { Component, DestroyRef, ViewEncapsulation, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import type { ManagedUser } from '@/features/dashboard/models/admin.models';
import {
    AppAvatarComponent,
    AppBadgeComponent,
    AppButtonComponent,
    AppInputComponent,
    AppSelectComponent,
    ConfirmService,
    ToastService,
} from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import type { ReviewGroup } from '../../models/blog.models';
import { ReviewGroupsApi } from '../../services/review-groups.api';
import { getReviewGroupError, reviewUserLabel } from './review-groups.utils';

export interface ReviewGroupMembersSheetData {
    group: ReviewGroup;
    /** Usuarios activos (los inactivos no pueden revisar). */
    users: ManagedUser[];
    /** Se llama tras cada alta/baja para que la tabla se refresque. */
    onChange: () => void;
}

export const REVIEW_GROUP_SHEET_TITLE_ID = 'review-group-members-title';

@Component({
    selector: 'app-review-group-members-sheet',
    imports: [
        FormsModule,
        ReactiveFormsModule,
        MatDialogModule,
        MatIconModule,
        AppAvatarComponent,
        AppBadgeComponent,
        AppButtonComponent,
        AppInputComponent,
        AppSelectComponent,
    ],
    templateUrl: './review-group-members-sheet.html',
    styleUrl: './review-group-members-sheet.scss',
    // Los estilos del panel (.review-group-sheet-panel) viven fuera del host.
    encapsulation: ViewEncapsulation.None,
    host: { class: 'review-group-sheet' },
})
export class ReviewGroupMembersSheetComponent {
    private readonly data = inject<ReviewGroupMembersSheetData>(MAT_DIALOG_DATA);
    private readonly api = inject(ReviewGroupsApi);
    private readonly confirm = inject(ConfirmService);
    private readonly toast = inject(ToastService);
    private readonly destroyRef = inject(DestroyRef);

    readonly titleId = REVIEW_GROUP_SHEET_TITLE_ID;
    readonly group = this.data.group;
    readonly memberIds = signal<number[]>([...this.data.group.usuarioIds]);
    readonly pendingUserId = signal<number | null>(null);
    readonly adding = signal(false);
    readonly errorMessage = signal('');
    readonly filter = signal('');

    readonly userControl = new FormControl<number | null>(null);

    private readonly usersById = new Map(this.data.users.map((user) => [user.id, user]));

    readonly members = computed(() =>
        this.memberIds()
            .map((id) => ({ id, user: this.usersById.get(id) ?? null }))
            .sort((a, b) => this.label(a.id).localeCompare(this.label(b.id), 'es')),
    );

    readonly filteredMembers = computed(() => {
        const term = this.filter().trim().toLocaleLowerCase('es');
        if (!term) return this.members();
        return this.members().filter(({ id, user }) =>
            [user?.nombreUsuario, user?.correo, user?.area, user?.cargo, `#${id}`]
                .some((value) => value?.toLocaleLowerCase('es').includes(term)),
        );
    });

    readonly candidateOptions = computed<SelectOption<number>[]>(() => {
        const members = new Set(this.memberIds());
        return this.data.users
            .filter((user) => !members.has(user.id))
            .map((user) => ({
                value: user.id,
                label: reviewUserLabel(user, user.id),
                description: [user.correo, user.area].filter(Boolean).join(' · ') || undefined,
            }));
    });

    readonly busy = computed(() => this.adding() || this.pendingUserId() !== null);

    label(userId: number): string {
        return reviewUserLabel(this.usersById.get(userId), userId);
    }

    memberDetail(user: ManagedUser): string {
        return [user.correo, user.area, user.cargo].filter(Boolean).join(' · ') || `#${user.id}`;
    }

    addMember(): void {
        const userId = this.userControl.value;
        if (userId === null || this.busy()) return;

        this.adding.set(true);
        this.errorMessage.set('');
        this.api
            .addUser(this.group.id, userId)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.adding.set(false)),
            )
            .subscribe({
                next: () => {
                    this.memberIds.update((ids) => [...ids, userId]);
                    this.userControl.setValue(null);
                    this.toast.success(`${this.label(userId)} se agregó como revisor.`);
                    this.data.onChange();
                },
                error: (error: unknown) =>
                    this.errorMessage.set(getReviewGroupError(error, 'No se pudo agregar al revisor.')),
            });
    }

    async removeMember(userId: number): Promise<void> {
        if (this.busy()) return;
        const isLast = this.memberIds().length === 1;
        const confirmed = await this.confirm.ask({
            title: '¿Quitar revisor?',
            message: isLast
                ? `${this.label(userId)} es el único revisor. Sin integrantes, el grupo no podrá asignarse a versiones nuevas.`
                : `${this.label(userId)} dejará de recibir versiones nuevas de este grupo. Las versiones ya asignadas no cambian.`,
            confirmLabel: 'Quitar',
            color: 'error',
            icon: 'person_remove',
        });
        if (!confirmed) return;

        this.pendingUserId.set(userId);
        this.errorMessage.set('');
        this.api
            .removeUser(this.group.id, userId)
            .pipe(
                takeUntilDestroyed(this.destroyRef),
                finalize(() => this.pendingUserId.set(null)),
            )
            .subscribe({
                next: () => {
                    this.memberIds.update((ids) => ids.filter((id) => id !== userId));
                    this.toast.success('Revisor quitado del grupo.');
                    this.data.onChange();
                },
                error: (error: unknown) =>
                    this.errorMessage.set(getReviewGroupError(error, 'No se pudo quitar al revisor.')),
            });
    }
}
