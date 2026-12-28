import { environment } from '@env/environment';

/** Origen de la API (sin el `/api` final): `GET http://host/uploads/...` sirve los archivos ahí, no bajo la ruta de la API. */
const API_ORIGIN = (() => {
  try {
    return environment.NG_APP_URL_AUTH ? new URL(environment.NG_APP_URL_AUTH).origin : '';
  } catch {
    return '';
  }
})();

/** El backend devuelve rutas relativas para los medios (p. ej. `/uploads/avatars/x.png`); hay
 * que anteponer el origen de la API para que `<img>`/`<video>` resuelvan contra ese host y no
 * contra el de la app Angular. Si `url` ya es absoluta, se devuelve tal cual. */
export function resolveMediaUrl(url: string): string {
  if (!url || !API_ORIGIN) return url;
  try {
    return new URL(url, API_ORIGIN).href;
  } catch {
    return url;
  }
}
