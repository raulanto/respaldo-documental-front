export interface ProyectoApiResponse<T> {
    success: boolean;
    message: string | null;
    data: T | null;
    errors: string[] | null;
    pagination: { page: number; pageSize: number; totalItems: number; totalPages: number } | null;
}

export interface ProyectoDocumento {
    blogId: number;
    titulo: string;
    slug: string;
    categoria: string;
    estado: string;
    agregadoPorId: number;
    agregadoEn: string;
}

export interface Proyecto {
    id: number;
    nombre: string;
    descripcion: string | null;
    creadoPorId: number;
    creadoEn: string;
    actualizadoEn: string;
    documentos: ProyectoDocumento[];
}

export interface ProyectoSummary {
    id: number;
    nombre: string;
    descripcion: string | null;
    creadoPorId: number;
    totalDocumentos: number;
    creadoEn: string;
    actualizadoEn: string;
}

export interface ProyectoListQuery {
    page?: number;
    pageSize?: number;
    search?: string;
}

export interface CreateProyectoRequest {
    nombre: string;
    descripcion?: string | null;
    blogIds?: number[];
}

export interface UpdateProyectoRequest {
    nombre: string;
    descripcion?: string | null;
}

/** `codigo`: solo para quien administra el enlace (viene cifrado desde el backend). */
export interface ProyectoLink {
    id: number;
    token: string;
    url: string;
    requiereCodigo: boolean;
    codigo: string | null;
    expiraEn: string | null;
    maxUsos: number | null;
    usos: number;
    revocado: boolean;
    creadoEn: string;
}

export interface ProyectoLinkCreated {
    id: number;
    token: string;
    url: string;
    codigo: string | null;
    expiraEn: string | null;
    maxUsos: number | null;
}

export interface CreateProyectoLinkRequest {
    codigo?: string | null;
    expiraEn?: string | null;
    maxUsos?: number | null;
}

/** `codigo`: como en `ProyectoLink`; solo para quien administra la invitación. */
export interface ProyectoInvitation {
    id: number;
    usuarioId: number | null;
    email: string | null;
    estado: string;
    revocada: boolean;
    url: string;
    requiereCodigo: boolean;
    codigo: string | null;
    maxUsos: number | null;
    usos: number;
    expiraEn: string | null;
    creadoEn: string;
    aceptadaEn: string | null;
}

export interface ProyectoInvitationCreated {
    id: number;
    token: string;
    url: string;
    codigo: string | null;
    maxUsos: number | null;
    expiraEn: string | null;
    correoEnviado: boolean;
}

/** `codigo`: obligatorio si se invita por `email`. Exactamente uno de `usuarioId`/`email`. */
export interface CreateProyectoInvitationRequest {
    usuarioId?: number | null;
    email?: string | null;
    expiraEn?: string | null;
    codigo?: string | null;
    maxUsos?: number | null;
}

/** Lectura pública (enlace, sin sesión): contenido ya listo para mostrarse. */
export interface ProyectoDocumentoPublico {
    blogId: number;
    titulo: string;
    descripcion: string | null;
    categoria: string;
    contenidoHtml: string;
    contenidoPdfUrl: string | null;
}

export interface ProyectoRead {
    id: number;
    nombre: string;
    descripcion: string | null;
    actualizadoEn: string;
    documentos: ProyectoDocumentoPublico[];
}
