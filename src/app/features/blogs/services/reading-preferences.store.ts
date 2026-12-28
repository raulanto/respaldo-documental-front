import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import {
  DEFAULT_READING_PREFERENCES,
  normalizeReadingPreferences,
  ReadingPreferences,
} from '../models/reading-preferences.models';

const STORAGE_KEY = 'blog-reading-preferences';

/**
 * Preferencias de lectura del usuario actual. Son personales y de este
 * navegador: se guardan en `localStorage` y se recuerdan entre documentos.
 */
@Injectable({ providedIn: 'root' })
export class ReadingPreferencesStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly _preferences = signal<ReadingPreferences>(this.load());

  readonly preferences = this._preferences.asReadonly();
  readonly isCustomized = computed(() => {
    const current = this._preferences();
    return (Object.keys(DEFAULT_READING_PREFERENCES) as (keyof ReadingPreferences)[]).some(
      (key) => current[key] !== DEFAULT_READING_PREFERENCES[key],
    );
  });

  update<K extends keyof ReadingPreferences>(key: K, value: ReadingPreferences[K]): void {
    this.set({ ...this._preferences(), [key]: value });
  }

  reset(): void {
    this.set({ ...DEFAULT_READING_PREFERENCES });
  }

  private set(preferences: ReadingPreferences): void {
    const normalized = normalizeReadingPreferences(preferences);
    this._preferences.set(normalized);
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Almacenamiento bloqueado (modo privado, políticas del navegador): se usa solo en memoria.
    }
  }

  private load(): ReadingPreferences {
    if (!this.isBrowser) return { ...DEFAULT_READING_PREFERENCES };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalizeReadingPreferences(JSON.parse(raw)) : { ...DEFAULT_READING_PREFERENCES };
    } catch {
      return { ...DEFAULT_READING_PREFERENCES };
    }
  }
}
