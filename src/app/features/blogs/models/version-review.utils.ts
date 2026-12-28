import type { BadgeColor } from '@shared/ui';
import type { BlogVersion, BlogVersionReviewer } from './blog.models';

/** Trabajo en curso del autor: aún no se envía a validación (sin revisores ni avisos). */
export function isVersionDraft(version: BlogVersion): boolean {
    return version.estado.trim().toUpperCase() === 'BORRADOR';
}

export function isVersionPending(version: BlogVersion): boolean {
    return version.estado.trim().toUpperCase().startsWith('PENDIENTE');
}

export function isVersionValidated(version: BlogVersion): boolean {
    return version.estado.trim().toUpperCase() === 'VALIDADO';
}

/** Fue la versión vigente y la reemplazó una más nueva; puede reactivarse (ver `POST .../reactivar`). */
export function isVersionReplaced(version: BlogVersion): boolean {
    return version.estado.trim().toUpperCase() === 'REEMPLAZADO';
}

export function isVersionPublished(version: BlogVersion): boolean {
    return version.estado.trim().toUpperCase() === 'PUBLICADO';
}

/** "Versión 2.1.2" (número editable) o, si no tiene, "Versión 3" (consecutivo interno). */
export function versionDisplayName(version: Pick<BlogVersion, 'etiqueta' | 'numero'>): string {
    return `Versión ${version.etiqueta ?? version.numero}`;
}

export function versionStateLabel(version: BlogVersion): string {
    if (isVersionPublished(version)) return 'Publicado';
    if (isVersionValidated(version)) return 'Validado';
    if (isVersionPending(version)) return 'Pendiente';
    if (isVersionReplaced(version)) return 'Reemplazado';
    if (isVersionDraft(version)) return 'Borrador';
    return version.estado || 'Sin estado';
}

export function versionStateColor(version: BlogVersion): BadgeColor {
    if (isVersionPublished(version)) return 'primary';
    if (isVersionValidated(version)) return 'success';
    if (isVersionPending(version)) return 'warning';
    if (isVersionReplaced(version)) return 'neutral';
    if (isVersionDraft(version)) return 'info';
    return 'neutral';
}

export function validatedReviewers(version: BlogVersion): BlogVersionReviewer[] {
    return version.revisores.filter((reviewer) => reviewer.validadoEn !== null);
}

export function pendingReviewers(version: BlogVersion): BlogVersionReviewer[] {
    return version.revisores.filter((reviewer) => reviewer.validadoEn === null);
}

export function reviewerProgress(version: BlogVersion): string {
    return `${validatedReviewers(version).length} de ${version.revisores.length} revisores validaron`;
}

export function hasUserValidated(version: BlogVersion, userId: number | null): boolean {
    return (
        userId !== null &&
        version.revisores.some((reviewer) => reviewer.usuarioId === userId && reviewer.validadoEn !== null)
    );
}

/** Garantiza que la validación recién registrada se refleje aunque el backend no la devuelva. */
export function withUserValidation(version: BlogVersion, userId: number | null): BlogVersion {
    if (userId === null) return version;
    const now = new Date().toISOString();
    const exists = version.revisores.some((reviewer) => reviewer.usuarioId === userId);
    const revisores = exists
        ? version.revisores.map((reviewer) =>
              reviewer.usuarioId === userId && !reviewer.validadoEn ? { ...reviewer, validadoEn: now } : reviewer,
          )
        : [...version.revisores, { usuarioId: userId, validadoEn: now }];
    return { ...version, revisores };
}

