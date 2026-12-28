import type { ManagedUser } from '@/features/dashboard/models/admin.models';

export function getReviewGroupError(error: unknown, fallback: string): string {
    if (typeof error === 'object' && error !== null && 'error' in error) {
        const body = error.error;
        if (typeof body === 'object' && body !== null && 'message' in body) {
            const message = body.message;
            if (typeof message === 'string' && message) return message;
        }
    }
    return error instanceof Error ? error.message : fallback;
}

/** Nombre legible del usuario; si no está en la lista de activos, cae en "Usuario #id". */
export function reviewUserLabel(user: ManagedUser | null | undefined, userId: number): string {
    return user?.nombreUsuario || user?.correo || `Usuario #${userId}`;
}
