import type { BadgeColor } from '@shared/ui';
import { resolveMediaUrl } from '@core/utils/media-url';

export type BlogVisibility = 'PRIVADO' | 'INVITADOS' | 'PUBLICO';
export type BlogState = 'BORRADOR' | 'PUBLICADO' | 'ARCHIVADO';
export const BLOG_CATEGORIES = [
    'BLOG',
    'CIRCULARES',
    'MANUALES',
    'PROCEDIMIENTOS',
    'POLITICAS',
    'CODIGOS',
    'REGLAMENTOS',
    'LINEAMIENTOS',
    'GUIAS',
    'PLANES',
    'PROGRAMAS',
] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export const BLOG_CATEGORY_LABELS: Record<BlogCategory, string> = {
    BLOG: 'Blog',
    CIRCULARES: 'Circular',
    MANUALES: 'Manual',
    PROCEDIMIENTOS: 'Procedimiento',
    POLITICAS: 'Política',
    CODIGOS: 'Código',
    REGLAMENTOS: 'Reglamento',
    LINEAMIENTOS: 'Lineamiento',
    GUIAS: 'Guía',
    PLANES: 'Plan',
    PROGRAMAS: 'Programa',
};

/** Texto del botón/opción "crear" por categoría (con concordancia de género; "BLOG" no aplica). */
export const BLOG_CATEGORY_CREATE_LABELS: Partial<Record<BlogCategory, string>> = {
    CIRCULARES: 'Nueva circular',
    MANUALES: 'Nuevo manual',
    PROCEDIMIENTOS: 'Nuevo procedimiento',
    POLITICAS: 'Nueva política',
    CODIGOS: 'Nuevo código',
    REGLAMENTOS: 'Nuevo reglamento',
    LINEAMIENTOS: 'Nuevo lineamiento',
    GUIAS: 'Nueva guía',
    PLANES: 'Nuevo plan',
    PROGRAMAS: 'Nuevo programa',
};

export function isBlogCategory(value: string | null): value is BlogCategory {
    return BLOG_CATEGORIES.some((category) => category === value);
}

export function blogCategoryLabel(category: BlogCategory): string {
    return BLOG_CATEGORY_LABELS[category];
}

/** Sin áreas/cargos destino, estas categorías quedan disponibles para todo usuario activo al publicarse. */
export function isOpenToActiveUsersWithoutDestination(category: BlogCategory): boolean {
    return (
        category === 'MANUALES' ||
        category === 'PROCEDIMIENTOS' ||
        category === 'CODIGOS' ||
        category === 'REGLAMENTOS' ||
        category === 'LINEAMIENTOS' ||
        category === 'GUIAS' ||
        category === 'PLANES' ||
        category === 'PROGRAMAS'
    );
}

export interface BlogPagination {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export interface BlogApiResponse<T> {
    success: boolean;
    message: string | null;
    data: T | null;
    errors: string[] | null;
    pagination: BlogPagination | null;
    timestamp?: string;
}

export interface BlogTag {
    id: number;
    nombre: string;
    slug?: string;
}

export interface BlogMedia {
    id: number;
    url: string;
    nombre: string;
    tipo: string;
    contentType: string;
    tamano: number;
    nombreOriginal?: string;
    mimeType?: string;
    tamanoBytes?: number;
}

export interface BlogAuthor {
    id: number;
    nombreUsuario: string;
}

export interface BlogAreaDestination {
    id: number;
    nombre: string | null;
}

export interface BlogCargoDestination {
    id: number;
    areaId: number | null;
    nombre: string | null;
}

export interface BlogSummary {
    id: number;
    titulo: string;
    descripcion: string | null;
    slug: string;
    portadaUrl: string | null;
    categoria: BlogCategory;
    codigo: string | null;
    tipoProceso: string | null;
    macroproceso: string | null;
    proceso: string | null;
    subproceso: string | null;
    plantillaId: string | null;
    estadoAprobacion: string | null;
    areaDestinoId: number | null;
    areaDestino: string | null;
    cargoDestinoId: number | null;
    cargoDestino: string | null;
    areasDestino: BlogAreaDestination[];
    cargosDestino: BlogCargoDestination[];
    visibilidad: BlogVisibility;
    estado: BlogState;
    etiquetas: string[];
    autor: BlogAuthor | null;
    creadoEn: string;
    actualizadoEn: string;
}

export interface Blog extends BlogSummary {
    contenidoMd: string;
    contenidoHtml?: string | null;
    /** PDF adjunto que se muestra en vez del Markdown al leer el contenido. */
    contenidoPdfMediaId: number | null;
    contenidoPdfUrl: string | null;
    mediaIds: number[];
    media?: BlogMedia[];
    validaciones?: BlogValidation[];
    /** Control de cambios (solo en lectura): versiones publicadas, de la más antigua a la vigente. */
    controlCambios?: BlogChangeLogEntry[];
}

/** Fila del control de cambios de un documento. */
export interface BlogChangeLogEntry {
    versionId: number;
    /** Número visible de la versión (p. ej. "2.1.2"). */
    version: string;
    fecha: string;
    responsable: string | null;
    descripcion: string | null;
}

function normalizeChangeLog(raw: unknown): BlogChangeLogEntry[] {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
        .map((item) => ({
            versionId: Number(item['versionId'] ?? 0),
            version: String(item['version'] ?? ''),
            fecha: String(item['fecha'] ?? ''),
            responsable: typeof item['responsable'] === 'string' ? item['responsable'] : null,
            descripcion: typeof item['descripcion'] === 'string' ? item['descripcion'] : null,
        }));
}

export interface BlogValidation {
    usuarioId: number;
    validadoEn: string;
}

export interface BlogVersionReviewer {
    usuarioId: number;
    validadoEn: string | null;
}

export interface BlogVersion {
    id: number;
    numero: number;
    /** Número de versión visible y editable (p. ej. "2.1.2"); `numero` es el consecutivo interno. */
    etiqueta: string | null;
    estado: string;
    titulo: string;
    descripcion: string | null;
    contenidoMd: string;
    portadaUrl: string | null;
    /** `portadaUrl` tal como la guarda la API (sin resolver); es la que se reenvía al editar un borrador. */
    portadaUrlOriginal: string | null;
    etiquetas: string[];
    mediaIds: number[];
    contenidoPdfMediaId: number | null;
    contenidoPdfUrl: string | null;
    modificadoEn: string | null;
    grupoId: number | null;
    grupoNombre: string | null;
    apartadosAfectados: string[];
    revisores: BlogVersionReviewer[];
    /** Descripción de la modificación (control de cambios); `null` = se muestran los apartados afectados. */
    descripcionCambio: string | null;
}

export interface PendingBlogVersion extends BlogVersion {
    blogId: number;
}

export interface BackendBlogVersionListDto {
    items: unknown[] | null;
    page: number;
    pageSize: number;
    total: number;
}

export interface ReviewGroup {
    id: number;
    nombre: string;
    activo: boolean;
    usuarioIds: number[];
}

export function normalizeBlogVersion(raw: unknown): BlogVersion {
    const version = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const reviewers = Array.isArray(version['revisores']) ? version['revisores'] : [];

    return {
        id: Number(version['id'] ?? 0),
        numero: Number(version['numero'] ?? 0),
        etiqueta: typeof version['etiqueta'] === 'string' && version['etiqueta'] ? version['etiqueta'] : null,
        estado: String(version['estado'] ?? ''),
        titulo: String(version['titulo'] ?? ''),
        descripcion: typeof version['descripcion'] === 'string' ? version['descripcion'] : null,
        contenidoMd: String(version['contenidoMd'] ?? ''),
        portadaUrl: typeof version['portadaUrl'] === 'string' && version['portadaUrl'] ? resolveMediaUrl(version['portadaUrl']) : null,
        portadaUrlOriginal: typeof version['portadaUrl'] === 'string' && version['portadaUrl'] ? version['portadaUrl'] : null,
        etiquetas: normalizeTagNames(version['etiquetas']),
        mediaIds: Array.isArray(version['mediaIds'])
            ? version['mediaIds'].filter((id): id is number => typeof id === 'number')
            : [],
        modificadoEn: typeof version['modificadoEn'] === 'string' ? version['modificadoEn'] : null,
        contenidoPdfMediaId: typeof version['contenidoPdfMediaId'] === 'number' ? version['contenidoPdfMediaId'] : null,
        contenidoPdfUrl: typeof version['contenidoPdfUrl'] === 'string' ? resolveMediaUrl(version['contenidoPdfUrl']) : null,
        grupoId: typeof version['grupoId'] === 'number' ? version['grupoId'] : null,
        grupoNombre: typeof version['grupoNombre'] === 'string' ? version['grupoNombre'] : null,
        apartadosAfectados: Array.isArray(version['apartadosAfectados'])
            ? version['apartadosAfectados'].filter((section): section is string => typeof section === 'string')
            : [],
        revisores: reviewers
            .filter((reviewer): reviewer is Record<string, unknown> => typeof reviewer === 'object' && reviewer !== null)
            .map((reviewer) => ({
                usuarioId: Number(reviewer['usuarioId'] ?? 0),
                validadoEn: typeof reviewer['validadoEn'] === 'string' ? reviewer['validadoEn'] : null,
            })),
        descripcionCambio:
            typeof version['descripcionCambio'] === 'string' && version['descripcionCambio']
                ? version['descripcionCambio']
                : null,
    };
}

export function normalizePendingBlogVersion(raw: unknown): PendingBlogVersion {
    const version = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const blogId = Number(version['blogId'] ?? 0);
    if (!Number.isSafeInteger(blogId) || blogId <= 0) {
        throw new Error('La versión pendiente recibida no incluye un blogId válido.');
    }

    return {
        ...normalizeBlogVersion(raw),
        blogId,
    };
}

/**
 * Documento tal como quedaría al publicar `version`: conserva lo que no se versiona
 * (categoría, plantilla, destinos) y toma de la versión todo lo que el revisor valida.
 * Portada, etiquetas y PDF no heredan del documento: si la versión no los trae, se quitaron.
 */
export function blogFromVersion(blog: Blog, version: BlogVersion): Blog {
    return {
        ...blog,
        titulo: version.titulo || blog.titulo,
        descripcion: version.descripcion || blog.descripcion,
        contenidoMd: version.contenidoMd,
        contenidoHtml: null,
        portadaUrl: version.portadaUrl,
        etiquetas: version.etiquetas,
        contenidoPdfMediaId: version.contenidoPdfMediaId,
        contenidoPdfUrl: version.contenidoPdfUrl,
    };
}

export interface BackendEtiquetaDto {
    id: number;
    nombre: string;
    slug?: string;
}

export interface BackendBlogMediaDto {
    id: number;
    nombreOriginal: string;
    url: string;
    mimeType: string;
    tamanoBytes: number;
}

export interface BackendBlogSummaryDto {
    id: number;
    slug: string;
    titulo: string;
    descripcion: string | null;
    portadaUrl: string | null;
    categoria?: string | null;
    codigo?: string | null;
    tipoProceso?: string | null;
    macroproceso?: string | null;
    proceso?: string | null;
    subproceso?: string | null;
    plantillaId?: string | null;
    estadoAprobacion?: string | null;
    areaDestinoId?: number | null;
    areaDestino?: string | null;
    cargoDestinoId?: number | null;
    cargoDestino?: string | null;
    areasDestino?: BlogAreaDestination[] | null;
    cargosDestino?: BlogCargoDestination[] | null;
    estado: BlogState;
    visibilidad: BlogVisibility;
    creadoPorId: number;
    creadoEn: string;
    actualizadoEn?: string | null;
    etiquetas: (string | BackendEtiquetaDto)[];
}

export interface BackendBlogListDto {
    items: BackendBlogSummaryDto[];
    page: number;
    pageSize: number;
    total: number;
}

export interface BackendBlogReadDto {
    blog: BackendBlogSummaryDto;
    contenidoMd: string;
    contenidoHtml?: string | null;
}

export interface BackendBlogDto extends BackendBlogSummaryDto {
    contenidoMd: string;
    contenidoHtml?: string | null;
    contenidoPdfMediaId?: number | null;
    contenidoPdfUrl?: string | null;
    actualizadoEn?: string | null;
    publicadoEn?: string | null;
    media?: BackendBlogMediaDto[];
    mediaIds?: number[];
}

export function normalizeTagNames(tags: unknown): string[] {
    if (!Array.isArray(tags)) return [];
    return tags
        .map((tag) => {
            if (typeof tag === 'string') return tag.trim();
            if (tag && typeof tag === 'object' && 'nombre' in tag && typeof (tag as { nombre: unknown }).nombre === 'string') {
                return (tag as { nombre: string }).nombre.trim();
            }
            return '';
        })
        .filter((name) => name.length > 0);
}

function normalizeDestinationId(item: unknown): number | null {
    const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : null;
    const rawId = typeof item === 'number' ? item : (record?.['id'] ?? record?.['areaDestinoId'] ?? record?.['cargoDestinoId']);
    const id = Number(rawId);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizeAreaDestinations(value: unknown): BlogAreaDestination[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item) => {
        const id = normalizeDestinationId(item);
        if (id === null) return [];
        const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return [{ id, nombre: typeof record['nombre'] === 'string' ? record['nombre'] : null }];
    });
}

function normalizeCargoDestinations(value: unknown): BlogCargoDestination[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item) => {
        const id = normalizeDestinationId(item);
        if (id === null) return [];
        const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return [
            {
                id,
                areaId: typeof record['areaId'] === 'number' ? record['areaId'] : null,
                nombre: typeof record['nombre'] === 'string' ? record['nombre'] : null,
            },
        ];
    });
}

export function normalizeBlogSummary(item: unknown): BlogSummary {
    const b = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const creadoEn = typeof b['creadoEn'] === 'string' ? b['creadoEn'] : new Date().toISOString();
    const actualizadoEn = typeof b['actualizadoEn'] === 'string' ? b['actualizadoEn'] : creadoEn;
    const etiquetas = normalizeTagNames(b['etiquetas']);
    const autor =
        b['autor'] && typeof b['autor'] === 'object'
            ? (b['autor'] as BlogAuthor)
            : b['creadoPorId']
              ? { id: Number(b['creadoPorId']), nombreUsuario: `Usuario #${b['creadoPorId']}` }
              : null;
    const rawCategory = typeof b['categoria'] === 'string' ? b['categoria'] : null;
    const categoria = isBlogCategory(rawCategory) ? rawCategory : 'BLOG';
    const responseAreas = normalizeAreaDestinations(b['areasDestino']);
    const responseCargos = normalizeCargoDestinations(b['cargosDestino']);
    const areasDestino =
        responseAreas.length > 0
            ? responseAreas
            : typeof b['areaDestinoId'] === 'number'
              ? [
                    {
                        id: b['areaDestinoId'],
                        nombre: typeof b['areaDestino'] === 'string' ? b['areaDestino'] : null,
                    },
                ]
              : [];
    const cargosDestino =
        responseCargos.length > 0
            ? responseCargos
            : typeof b['cargoDestinoId'] === 'number'
              ? [
                    {
                        id: b['cargoDestinoId'],
                        areaId: null,
                        nombre: typeof b['cargoDestino'] === 'string' ? b['cargoDestino'] : null,
                    },
                ]
              : [];

    return {
        id: Number(b['id'] ?? 0),
        titulo: String(b['titulo'] ?? ''),
        descripcion: (b['descripcion'] as string | null) ?? null,
        slug: String(b['slug'] ?? ''),
        portadaUrl: (b['portadaUrl'] as string | null) ?? null,
        categoria,
        codigo: typeof b['codigo'] === 'string' ? b['codigo'] : null,
        tipoProceso: typeof b['tipoProceso'] === 'string' ? b['tipoProceso'] : null,
        macroproceso: typeof b['macroproceso'] === 'string' ? b['macroproceso'] : null,
        proceso: typeof b['proceso'] === 'string' ? b['proceso'] : null,
        subproceso: typeof b['subproceso'] === 'string' ? b['subproceso'] : null,
        plantillaId: typeof b['plantillaId'] === 'string' ? b['plantillaId'] : null,
        estadoAprobacion: typeof b['estadoAprobacion'] === 'string' ? b['estadoAprobacion'] : null,
        areaDestinoId: typeof b['areaDestinoId'] === 'number' ? b['areaDestinoId'] : (areasDestino[0]?.id ?? null),
        areaDestino: typeof b['areaDestino'] === 'string' ? b['areaDestino'] : (areasDestino[0]?.nombre ?? null),
        cargoDestinoId: typeof b['cargoDestinoId'] === 'number' ? b['cargoDestinoId'] : (cargosDestino[0]?.id ?? null),
        cargoDestino: typeof b['cargoDestino'] === 'string' ? b['cargoDestino'] : (cargosDestino[0]?.nombre ?? null),
        areasDestino,
        cargosDestino,
        visibilidad: (b['visibilidad'] as BlogVisibility) ?? 'PRIVADO',
        estado: (b['estado'] as BlogState) ?? 'BORRADOR',
        etiquetas,
        autor,
        creadoEn,
        actualizadoEn,
    };
}

export function isBlogApproved(blog: BlogSummary): boolean {
    const status = (blog.estadoAprobacion ?? '').trim().toLocaleUpperCase('es-MX');
    return ['APROBADO', 'APROBADA', 'VALIDADO', 'VALIDADA'].includes(status);
}

/**
 * Si esta instancia sigue el flujo de versiones/validación (como un documento)
 * o no (como un BLOG: visible sin exigir VALIDADO, `PATCH /estado` publica/archiva
 * directo). Para la mayoría de las categorías lo decide la categoría; para
 * CIRCULARES lo decide `estadoAprobacion` en tiempo de ejecución, porque la misma
 * circular puede o no haber pasado por un grupo revisor según cómo se creó/editó
 * (ver AGENTS circulares.md §1-2). Nunca volver a inferirlo solo de la categoría.
 *
 * Importante: se reconoce positivamente el estado "sí sigue el flujo"
 * (PENDIENTE/VALIDADO/RECHAZADO), en vez de excluir solo un valor "NO_REQUERIDA"
 * exacto — si el backend no manda `estadoAprobacion` en absoluto para una
 * circular que nunca pasó por revisión (viene `null`/vacío), igual se trata
 * correctamente como "no sigue el flujo" en vez de caer por defecto al lado
 * contrario, que llevaba a pedir "Publicar" buscando una versión validada que
 * nunca existió.
 */
export function blogFollowsApprovalFlow(blog: BlogSummary): boolean {
    if (blog.categoria === 'BLOG') return false;
    if (blog.categoria !== 'CIRCULARES') return true;
    const status = (blog.estadoAprobacion ?? '').trim().toLocaleUpperCase('es-MX');
    return status.includes('PENDIENTE') || isBlogApproved(blog) || status.includes('RECHAZ');
}

export function blogApprovalLabel(blog: BlogSummary): string {
    if (!blogFollowsApprovalFlow(blog)) return 'No requiere validación';

    const status = (blog.estadoAprobacion ?? '').trim().toLocaleUpperCase('es-MX');
    if (!status || status.includes('PENDIENTE')) return 'Pendiente de aprobación';
    if (isBlogApproved(blog)) return 'Aprobado';
    if (status.includes('RECHAZ')) return 'Rechazado';
    return status.replaceAll('_', ' ');
}

export function blogApprovalColor(blog: BlogSummary): BadgeColor {
    if (isBlogApproved(blog)) return 'success';
    if ((blog.estadoAprobacion ?? '').toLocaleUpperCase('es-MX').includes('RECHAZ')) {
        return 'error';
    }
    return !blogFollowsApprovalFlow(blog) ? 'neutral' : 'warning';
}

/**
 * Si `userId` es el autor del contenido. Exige ambos ids: sin autor o sin sesión
 * nunca es autor (evita que `undefined === undefined` conceda permisos).
 */
export function isBlogAuthor(
    blog: { autor?: { id: number } | null } | null | undefined,
    userId: number | null | undefined,
): boolean {
    const authorId = blog?.autor?.id;
    return authorId !== undefined && authorId !== null && userId !== undefined && userId !== null && authorId === userId;
}

export function blogDestinationSummary(
    blog: Pick<BlogSummary, 'categoria' | 'areasDestino' | 'cargosDestino'>,
    includeOpenAccess = false,
): string {
    const destinations = [
        ...blog.areasDestino.map((area) => `Área: ${area.nombre || `#${area.id}`}`),
        ...blog.cargosDestino.map((cargo) => `Cargo: ${cargo.nombre || `#${cargo.id}`}`),
    ];
    if (destinations.length > 0) return destinations.join(' · ');
    if (includeOpenAccess && isOpenToActiveUsersWithoutDestination(blog.categoria)) {
        return 'Todos los usuarios activos al publicarse y validarse';
    }
    return 'Sin destinos específicos';
}

export function blogStateLabel(state: BlogState): string {
    switch (state) {
        case 'PUBLICADO':
            return 'Publicado';
        case 'ARCHIVADO':
            return 'Archivado';
        default:
            return 'Borrador';
    }
}

export function blogStateColor(state: BlogState): BadgeColor {
    switch (state) {
        case 'PUBLICADO':
            return 'success';
        case 'ARCHIVADO':
            return 'neutral';
        default:
            return 'warning';
    }
}

export function blogVisibilityLabel(visibility: BlogVisibility): string {
    switch (visibility) {
        case 'INVITADOS':
            return 'Invitados';
        case 'PUBLICO':
            return 'Público';
        default:
            return 'Privado';
    }
}

export function blogVisibilityIcon(visibility: BlogVisibility): string {
    switch (visibility) {
        case 'PUBLICO':
            return 'public';
        case 'INVITADOS':
            return 'group_add';
        default:
            return 'lock';
    }
}

/** Ícono Material que representa cada categoría (p. ej. cuando no hay portada). */
export const BLOG_CATEGORY_ICONS: Record<BlogCategory, string> = {
    BLOG: 'article',
    CIRCULARES: 'campaign',
    MANUALES: 'menu_book',
    PROCEDIMIENTOS: 'checklist',
    POLITICAS: 'policy',
    CODIGOS: 'balance',
    REGLAMENTOS: 'rule',
    LINEAMIENTOS: 'fact_check',
    GUIAS: 'explore',
    PLANES: 'flag',
    PROGRAMAS: 'event_note',
};

export function blogCategoryIcon(category: BlogCategory | null | undefined): string {
    return BLOG_CATEGORY_ICONS[category ?? 'BLOG'] ?? 'article';
}

export function normalizeBlog(raw: unknown): Blog {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const baseDto = (obj['blog'] && typeof obj['blog'] === 'object' ? obj['blog'] : obj) as Record<string, unknown>;
    const summary = normalizeBlogSummary(baseDto);
    const contenidoMd =
        typeof obj['contenidoMd'] === 'string'
            ? obj['contenidoMd']
            : typeof baseDto['contenidoMd'] === 'string'
              ? (baseDto['contenidoMd'] as string)
              : '';
    const contenidoHtml = typeof obj['contenidoHtml'] === 'string' ? obj['contenidoHtml'] : (baseDto['contenidoHtml'] as string | undefined);
    const rawPdfMediaId = obj['contenidoPdfMediaId'] ?? baseDto['contenidoPdfMediaId'];
    const contenidoPdfMediaId = typeof rawPdfMediaId === 'number' ? rawPdfMediaId : null;
    const rawPdfUrl = obj['contenidoPdfUrl'] ?? baseDto['contenidoPdfUrl'];
    const contenidoPdfUrl = typeof rawPdfUrl === 'string' && rawPdfUrl ? resolveMediaUrl(rawPdfUrl) : null;
    const validationData = obj['validaciones'] ?? baseDto['validaciones'];
    const validaciones = Array.isArray(validationData)
        ? validationData
              .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
              .map((item) => ({
                  usuarioId: Number(item['usuarioId'] ?? 0),
                  validadoEn: String(item['validadoEn'] ?? ''),
              }))
        : undefined;

    let mediaIds: number[] = [];
    if (Array.isArray(obj['mediaIds'])) {
        mediaIds = (obj['mediaIds'] as unknown[]).map(Number).filter(Number.isFinite);
    } else if (Array.isArray(baseDto['mediaIds'])) {
        mediaIds = (baseDto['mediaIds'] as unknown[]).map(Number).filter(Number.isFinite);
    } else if (Array.isArray(baseDto['media'])) {
        mediaIds = (baseDto['media'] as { id: number }[]).map((m) => Number(m.id)).filter(Number.isFinite);
    } else if (Array.isArray(obj['media'])) {
        mediaIds = (obj['media'] as { id: number }[]).map((m) => Number(m.id)).filter(Number.isFinite);
    }

    return {
        ...summary,
        contenidoMd,
        contenidoHtml,
        contenidoPdfMediaId,
        contenidoPdfUrl,
        mediaIds,
        validaciones,
        controlCambios: normalizeChangeLog(obj['controlCambios'] ?? baseDto['controlCambios']),
    };
}

export function normalizeBlogMedia(raw: unknown): BlogMedia {
    const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const nombreOriginal = String(m['nombreOriginal'] ?? m['nombre'] ?? '');
    const mimeType = String(m['mimeType'] ?? m['tipo'] ?? m['contentType'] ?? '');
    const tamanoBytes = Number(m['tamanoBytes'] ?? m['tamano'] ?? 0);
    return {
        id: Number(m['id'] ?? 0),
        url: resolveMediaUrl(String(m['url'] ?? '')),
        nombre: nombreOriginal,
        nombreOriginal,
        tipo: mimeType,
        mimeType,
        contentType: mimeType,
        tamano: tamanoBytes,
        tamanoBytes,
    };
}

export interface BlogVisitSummary {
    usuarioId: number;
    veces: number;
    primeraVez: string;
    ultimaVez: string;
}

export interface BlogVisits {
    blogId: number;
    totalVistas: number;
    vistasAnonimas: number;
    vistas: BlogVisitSummary[];
}

export function normalizeBlogVisits(raw: unknown): BlogVisits {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const rawVisits = Array.isArray(obj['vistas']) ? obj['vistas'] : [];
    return {
        blogId: Number(obj['blogId'] ?? 0),
        totalVistas: Number(obj['totalVistas'] ?? 0),
        vistasAnonimas: Number(obj['vistasAnonimas'] ?? 0),
        vistas: rawVisits
            .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
            .map((item) => ({
                usuarioId: Number(item['usuarioId'] ?? 0),
                veces: Number(item['veces'] ?? 0),
                primeraVez: String(item['primeraVez'] ?? ''),
                ultimaVez: String(item['ultimaVez'] ?? ''),
            })),
    };
}

/** Solo CIRCULARES publicadas: confirmación idempotente de "ya leí esto" por usuario. */
export interface BlogAcuse {
    usuarioId: number;
    enteradoEn: string;
}

export function normalizeBlogAcuse(raw: unknown): BlogAcuse {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    return {
        usuarioId: Number(obj['usuarioId'] ?? 0),
        enteradoEn: String(obj['enteradoEn'] ?? ''),
    };
}

export interface BlogListQuery {
    page?: number;
    pageSize?: number;
    etiqueta?: string;
    estado?: BlogState;
    search?: string;
    categoria?: BlogCategory;
}

export interface CreateBlogRequest {
    titulo: string;
    descripcion: string | null;
    contenidoMd: string;
    /** PDF adjunto que reemplaza al Markdown al leerse; válido para cualquier categoría. */
    contenidoPdfMediaId?: number | null;
    portadaUrl: string | null;
    visibilidad: BlogVisibility;
    etiquetas: string[];
    mediaIds: number[];
    categoria: BlogCategory;
    codigo?: string | null;
    tipoProceso?: string | null;
    macroproceso?: string | null;
    proceso?: string | null;
    subproceso?: string | null;
    plantillaId?: string | null;
    areaDestinoIds?: number[];
    cargoDestinoIds?: number[];
    areaDestinoId?: number | null;
    cargoDestinoId?: number | null;
    grupoRevisionId?: number;
    apartadosAfectados?: string[];
    /**
     * Documentos: `true` guarda (o actualiza) la versión BORRADOR sin enviarla a validación ni publicarla.
     * Con `false` y un borrador en curso, la API lo envía a validación (o publica la circular sin grupo).
     */
    borrador?: boolean;
}

export type UpdateBlogRequest = Omit<CreateBlogRequest, 'categoria' | 'areaDestinoIds' | 'cargoDestinoIds' | 'areaDestinoId' | 'cargoDestinoId'>;

export interface UpdateBlogStateRequest {
    estado: BlogState;
}

export interface UpdateBlogVisibilityRequest {
    visibilidad: BlogVisibility;
}

/**
 * `PATCH /blogs/{id}/destino`: reemplaza áreas/cargos destino y la visibilidad
 * sin crear versión ni tocar el contenido.
 */
export interface UpdateBlogDestinationRequest {
    areaDestinoIds: number[];
    cargoDestinoIds: number[];
    visibilidad: BlogVisibility;
}

export interface CreateEtiquetaRequest {
    nombre: string;
}

export interface CreateBlogLinkRequest {
    expiraEn?: string | null;
    maxUsos?: number | null;
    codigo?: string | null;
}

export interface BlogLink {
    id: number;
    token: string;
    /** URL del lector público, armada por la API con `EmailSettings:UrlFrontend`. */
    url: string;
    requiereCodigo: boolean;
    /**
     * Código de acceso en texto, solo para quien administra el enlace. `null` si no tiene código o
     * si la API ya no puede descifrarlo (enlaces creados antes de guardar el código).
     */
    codigo: string | null;
    expiraEn: string | null;
    maxUsos: number | null;
    usos: number;
    revocado: boolean;
    creadoEn: string;
}

export interface CreatedBlogLink extends BlogLink {
    codigo: string | null;
}

export interface CreateBlogInvitationRequest {
    usuarioId?: number | null;
    email?: string | null;
    expiraEn?: string | null;
    /** Obligatorio si la invitación es por correo: se envía en el correo y se pide al abrirla. */
    codigo?: string | null;
    /** Máximo de lecturas con el enlace; `null` = ilimitadas. */
    maxUsos?: number | null;
}

export type BlogInvitationState = 'PENDIENTE' | 'ACEPTADA' | 'REVOCADA' | 'EXPIRADA';

export interface BlogInvitation {
    id: number;
    usuarioId: number | null;
    email: string | null;
    estado: BlogInvitationState;
    revocada: boolean;
    /** Abre el contenido con el token de la invitación, sin sesión (`/blog/invitacion/:token`). */
    url: string;
    requiereCodigo: boolean;
    /** Código de acceso en texto (solo para quien administra la invitación); `null` si no tiene. */
    codigo: string | null;
    maxUsos: number | null;
    /** Lecturas hechas con el enlace de la invitación. */
    usos: number;
    expiraEn: string | null;
    creadoEn: string;
    aceptadaEn: string | null;
}

export interface CreatedBlogInvitation {
    id: number;
    token: string;
    url: string;
    codigo: string | null;
    maxUsos: number | null;
    expiraEn: string | null;
    /** La API dejó un correo con el enlace (y el código) en la bandeja de salida. */
    correoEnviado: boolean;
}
