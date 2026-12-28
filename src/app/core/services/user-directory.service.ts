import { Injectable, computed, inject, signal } from '@angular/core';
import { ADMIN_MANAGEMENT_PERMISSIONS } from '@core/models/auth.model';
import { AuthStore } from '@core/store/auth.store';

/**
 * Traduce IDs de usuario a nombres legibles en toda la app.
 *
 * La API de blogs (revisores, vistas, acuses, autor) solo devuelve \`usuarioId\`. Los nombres
 * salen de \`GET /api/auth/usuarios\`, que exige \`usuarios.editar\`: con ese permiso se carga
 * una sola vez y se reutiliza; sin él solo se conoce el nombre propio y el resto cae en
 * "Usuario #id".
 */
@Injectable({ providedIn: 'root' })
export class UserDirectoryService {
  private readonly auth = inject(AuthStore);
  private readonly users = signal<ReadonlyMap<number, { nombreUsuario: string; fotoPerfilUrl: string | null }>>(
    new Map(),
  );
  private loading: Promise<void> | null = null;

  /** Se puede consultar la lista completa de usuarios. */
  readonly canResolveAll = computed(() =>
    this.auth.hasPermission(ADMIN_MANAGEMENT_PERMISSIONS.users),
  );

  /** Carga los nombres y fotos (una vez por sesión). Seguro de llamar varias veces. */
  ensureLoaded(): Promise<void> {
    if (!this.canResolveAll()) return Promise.resolve();
    this.loading ??= this.auth
      .getUsers()
      .then((users) => {
        this.users.set(
          new Map(
            users
              .filter((user) => user.nombreUsuario)
              .map((user) => [user.id, { nombreUsuario: user.nombreUsuario, fotoPerfilUrl: user.fotoPerfilUrl }]),
          ),
        );
      })
      .catch(() => {
        // Sin nombres se muestra "Usuario #id"; se permite reintentar en la siguiente consulta.
        this.loading = null;
      });
    return this.loading;
  }

  /** Nombre del usuario o "Usuario #id" si no se conoce. Reactivo: úsalo en plantillas. */
  name(userId: number | null | undefined): string {
    if (userId === null || userId === undefined) return 'Usuario desconocido';
    const self = this.auth.user();
    if (self?.id === userId && self.nombreUsuario) return self.nombreUsuario;
    return this.users().get(userId)?.nombreUsuario ?? `Usuario #${userId}`;
  }

  /** Nombre a mostrar cuando la API trae un marcador "Usuario #id" en lugar del nombre. */
  resolve(userId: number | null | undefined, providedName: string | null | undefined): string {
    if (providedName && !/^Usuario #\d+$/.test(providedName)) return providedName;
    return this.name(userId);
  }

  /** Foto de perfil del usuario, o null si no tiene o no se conoce. Reactivo: úsalo en plantillas. */
  photo(userId: number | null | undefined): string | null {
    if (userId === null || userId === undefined) return null;
    const self = this.auth.user();
    if (self?.id === userId) return self.fotoPerfilUrl;
    return this.users().get(userId)?.fotoPerfilUrl ?? null;
  }
}
