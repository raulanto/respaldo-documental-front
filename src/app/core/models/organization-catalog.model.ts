export interface Area {
    id: number;
    nombre: string | null;
    descripcion: string | null;
    activo: boolean;
}

export interface Cargo {
    id: number;
    areaId: number;
    nombre: string | null;
    descripcion: string | null;
    activo: boolean;
}
