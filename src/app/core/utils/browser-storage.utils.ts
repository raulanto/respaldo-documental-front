/**
 * Acceso a `localStorage` que nunca lanza: en SSR no existe y en el navegador puede
 * estar bloqueado (modo privado, políticas). En esos casos la preferencia vive solo en memoria.
 */
function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readStorage(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    storage()?.setItem(key, value);
  } catch {
    // Almacenamiento bloqueado o lleno: se ignora.
  }
}

/** Lee un valor y lo acepta solo si está en `allowed`; si no, devuelve `fallback`. */
export function readStorageOption<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const saved = readStorage(key);
  return saved !== null && (allowed as readonly string[]).includes(saved) ? (saved as T) : fallback;
}
