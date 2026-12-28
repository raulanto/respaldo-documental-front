import { HttpErrorResponse } from '@angular/common/http';

/**
 * Mensaje legible para mostrar al usuario a partir de cualquier error de una petición.
 *
 * Prioridad:
 * 1. `message` del cuerpo `ApiResponse` del backend.
 * 2. `errors` del cuerpo (lista de strings), unidos con espacio.
 * 3. `Error.message` (p. ej. los `*.api.ts` lanzan `response.message` cuando `success: false`).
 * 4. `fallback`.
 */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse && typeof error.error === 'object' && error.error !== null) {
    const body = error.error as { message?: unknown; errors?: unknown };
    if (typeof body.message === 'string' && body.message) return body.message;
    if (
      Array.isArray(body.errors) &&
      body.errors.length > 0 &&
      body.errors.every((item) => typeof item === 'string')
    ) {
      return body.errors.join(' ');
    }
  }
  return error instanceof Error && error.message ? error.message : fallback;
}
