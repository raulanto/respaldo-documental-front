import { Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AppButtonComponent, AppButtonToggleComponent, AppSlideToggleComponent } from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import {
  READING_ALIGN_OPTIONS,
  READING_FONT_OPTIONS,
  READING_LINE_HEIGHT_OPTIONS,
  READING_SCALE,
  READING_SPACING_OPTIONS,
  READING_THEME_OPTIONS,
  READING_WIDTH_OPTIONS,
  ReadingAlign,
  ReadingFont,
  ReadingLineHeight,
  ReadingPreferences,
  ReadingSpacing,
  ReadingTheme,
  ReadingWidth,
} from '../../models/reading-preferences.models';
import { ReadingPreferencesStore } from '../../services/reading-preferences.store';

let nextId = 0;

/**
 * Barra de lectura fija arriba del documento (progreso, tiempo restante y
 * botón "Opciones de lectura") más el diálogo con las preferencias.
 */
@Component({
  selector: 'app-reading-settings',
  imports: [FormsModule, MatIconModule, AppButtonComponent, AppButtonToggleComponent, AppSlideToggleComponent],
  templateUrl: './reading-settings.html',
  styleUrl: './reading-settings.scss',
})
export class ReadingSettingsComponent {
  readonly store = inject(ReadingPreferencesStore);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  /** Minutos estimados de lectura del documento completo, si se conocen. */
  readonly readingMinutes = input<number | null>(null);
  /** Avance de lectura, de 0 a 1. */
  readonly progress = input(0);

  readonly id = `reading-settings-${nextId++}`;
  readonly open = signal(false);
  readonly scale = READING_SCALE;

  readonly percent = computed(() => Math.round(this.progress() * 100));
  readonly minutesLeft = computed(() => {
    const total = this.readingMinutes();
    if (total === null) return null;
    return Math.max(0, Math.ceil(total * (1 - this.progress())));
  });

  readonly themeOptions: SelectOption<ReadingTheme>[] = READING_THEME_OPTIONS;
  readonly fontOptions: SelectOption<ReadingFont>[] = READING_FONT_OPTIONS;
  readonly lineHeightOptions: SelectOption<ReadingLineHeight>[] = READING_LINE_HEIGHT_OPTIONS;
  readonly widthOptions: SelectOption<ReadingWidth>[] = READING_WIDTH_OPTIONS;
  readonly alignOptions: SelectOption<ReadingAlign>[] = READING_ALIGN_OPTIONS;
  readonly spacingOptions: SelectOption<ReadingSpacing>[] = READING_SPACING_OPTIONS;

  openDialog(): void {
    const dialog = this.dialog()?.nativeElement;
    if (!dialog || dialog.open) return;
    // `showModal` lo pone en la capa superior: no lo tapan toolbars ni contenedores con overflow,
    // atrapa el foco y se cierra con Escape.
    dialog.showModal();
    this.open.set(true);
  }

  closeDialog(): void {
    this.dialog()?.nativeElement.close();
  }

  onDialogClose(): void {
    this.open.set(false);
  }

  /** Clic en el fondo oscurecido (fuera de la hoja) cierra el diálogo. */
  onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog()?.nativeElement) this.closeDialog();
  }

  set<K extends keyof ReadingPreferences>(key: K, value: ReadingPreferences[K]): void {
    this.store.update(key, value);
  }

  changeScale(direction: 1 | -1): void {
    const current = this.store.preferences().escalaTexto;
    const next = Math.round((current + direction * READING_SCALE.step) * 100) / 100;
    this.setScale(next);
  }

  setScale(value: number): void {
    this.store.update('escalaTexto', Math.min(READING_SCALE.max, Math.max(READING_SCALE.min, Number(value))));
  }

  scalePercent(): string {
    return `${Math.round(this.store.preferences().escalaTexto * 100)}%`;
  }
}
