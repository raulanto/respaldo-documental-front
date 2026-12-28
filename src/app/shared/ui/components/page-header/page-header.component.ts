import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export type PageHeaderVariant = 'plain' | 'filled' | 'outlined';
export type PageHeaderDensity = 'comfortable' | 'compact';
export type PageHeaderSection = 'toolbar' | 'tabs' | 'extra';

export interface HeaderCrumb {
  label: string;
  /** Si lo defines, se renderiza como enlace <a>. Si no, como botón (usa (crumbClick)). */
  href?: string;
  /** Ícono mat-icon opcional (p. ej. 'home'). */
  icon?: string;
  /** Dato libre que recibes de vuelta en (crumbClick). */
  data?: unknown;
}

/**
 * Header de página rediseñado con estilo Material 3 expresivo y títulos más grandes.
 */
@Component({
  selector: 'app-page-header',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-page-header',
    '[class]': 'hostClasses()',
    '[style.--_top]': 'stickyOffset()',
  },
  template: `
    <div class="ph__main">
      @if (back()) {
        <button type="button" class="ph__back" aria-label="Volver" (click)="backClick.emit()">
          <mat-icon>arrow_back</mat-icon>
        </button>
      }
      <div class="ph__leading"><ng-content select="[appHeaderLeading]" /></div>

      <div class="ph__heading">
        <div class="ph__line">
          @if (breadcrumbs().length) {
            <nav class="ph__crumbs" aria-label="Ruta de navegación">
              <ol>
                @for (c of breadcrumbs(); track $index) {
                  <li>
                    @if (c.href) {
                      <a class="ph__crumb" [href]="c.href" (click)="crumbClick.emit(c)">
                        @if (c.icon) { <mat-icon>{{ c.icon }}</mat-icon> }{{ c.label }}
                      </a>
                    } @else {
                      <button type="button" class="ph__crumb" (click)="crumbClick.emit(c)">
                        @if (c.icon) { <mat-icon>{{ c.icon }}</mat-icon> }{{ c.label }}
                      </button>
                    }
                    <mat-icon class="ph__sep" aria-hidden="true">chevron_right</mat-icon>
                  </li>
                }
              </ol>
            </nav>
          }
          @if (title()) {
            <h1 class="ph__title" [attr.aria-level]="headingLevel()">{{ title() }}</h1>
          }
          <div class="ph__title-after"><ng-content select="[appHeaderTitleAfter]" /></div>
        </div>
        @if (description()) {
          <p class="ph__description">{{ description() }}</p>
        }
        <div class="ph__subtitle"><ng-content select="[appHeaderSubtitle]" /></div>
      </div>

      <div class="ph__actions"><ng-content select="[appHeaderActions]" /></div>
    </div>

    @if (!hidden('toolbar')) {
      <div class="ph__toolbar">
        <div class="ph__tb-start"><ng-content select="[appHeaderToolbar]" /></div>
        <span class="ph__divider" aria-hidden="true"></span>
        <div class="ph__filters" role="group" aria-label="Filtros"><ng-content select="[appHeaderFilters]" /></div>
        <div class="ph__tb-end"><ng-content select="[appHeaderToolbarEnd]" /></div>
      </div>
    }

    @if (!hidden('tabs')) {
      <div class="ph__tabs"><ng-content select="[appHeaderTabs]" /></div>
    }
    @if (!hidden('extra')) {
      <div class="ph__extra"><ng-content select="[appHeaderExtra]" /></div>
    }
  `,
  styles: [`
    :host.app-page-header {
      --_gap: 1rem;
      display: block;
      position: relative;
      box-sizing: border-box;
      padding: 1.5rem 2rem 1.25rem;
      color: var(--mat-sys-on-surface);
      font-family: inherit;
      background: transparent;
      transition: box-shadow 200ms ease;
    }
    :host.app-page-header--compact { padding: 0.875rem 1.25rem; --_gap: 0.75rem; }

    :host.app-page-header--filled {
      background: var(--mat-sys-surface-container-low, var(--mat-sys-surface));
      border-radius: 1.5rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }
    :host.app-page-header--outlined {
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 1.5rem;
    }
    :host.app-page-header--bordered { border-bottom: 1px solid var(--mat-sys-outline-variant); }

    :host.app-page-header--sticky {
      position: sticky;
      top: var(--_top, 0);
      z-index: 10;
      background: color-mix(in srgb, var(--mat-sys-surface) 90%, transparent);
      backdrop-filter: blur(12px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
    }

    /* ---------- Fila principal ---------- */
    .ph__main {
      display: flex;
      align-items: center;
      gap: var(--_gap);
      min-width: 0;
    }
    .ph__back {
      display: inline-grid; place-items: center; flex-shrink: 0;
      width: 2.75rem; height: 2.75rem; border: 0; border-radius: 50%;
      background: var(--mat-sys-surface-container); color: var(--mat-sys-on-surface); cursor: pointer;
      transition: background 0.2s ease;
      &:hover { background: var(--mat-sys-surface-container-high); }
      &:focus-visible { outline: 2px solid var(--mat-sys-primary); }
    }
    .ph__leading { display: flex; align-items: center; flex-shrink: 0; &:empty { display: none; } }

    .ph__heading { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.35rem; }
    .ph__line { display: flex; align-items: center; flex-wrap: wrap; min-width: 0; row-gap: 0.25rem; gap: 0.75rem; }

    .ph__title {
      margin: 0;
      font-size: 2rem;
      line-height: 2.4rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      overflow-wrap: anywhere;
      color: var(--mat-sys-on-surface);
    }
    :host.app-page-header--compact .ph__title { font-size: 1.35rem; line-height: 1.75rem; font-weight: 600; }
    .ph__title-after { display: inline-flex; align-items: center; &:empty { display: none; } }

    .ph__description { margin: 0; font-size: 1rem; color: var(--mat-sys-on-surface-variant); overflow-wrap: anywhere; line-height: 1.5; }
    .ph__subtitle { font-size: 0.9rem; color: var(--mat-sys-primary); font-weight: 600; &:empty { display: none; } }

    .ph__actions {
      display: flex; align-items: center; gap: 0.75rem; flex-shrink: 0; margin-left: auto;
      &:empty { display: none; }
    }

    /* ---------- Breadcrumbs ---------- */
    .ph__crumbs ol { display: flex; align-items: center; list-style: none; margin: 0; padding: 0; }
    .ph__crumbs li { display: inline-flex; align-items: center; }
    .ph__crumb {
      display: inline-flex; align-items: center; gap: 0.35rem;
      border: 0; background: transparent; padding: 0.2rem 0.5rem; margin: 0 -0.2rem;
      border-radius: 0.5rem; font: inherit; font-size: 0.85rem; font-weight: 500;
      color: var(--mat-sys-primary); text-decoration: none; cursor: pointer;
      transition: background 0.15s ease;
      &:hover { background: color-mix(in srgb, var(--mat-sys-primary) 10%, transparent); }
      &:focus-visible { outline: 2px solid var(--mat-sys-primary); }
      mat-icon { width: 1rem; height: 1rem; font-size: 1rem; }
    }
    .ph__sep { color: var(--mat-sys-outline); margin: 0 0.15rem; width: 1rem; height: 1rem; font-size: 1rem; }

    /* ---------- Toolbar (acción + filtros) ---------- */
    .ph__toolbar {
      display: none;
      align-items: center;
      gap: var(--_gap);
      margin-top: 1.25rem;
      min-width: 0;

      &:has(.ph__tb-start > *, .ph__filters > *, .ph__tb-end > *) { display: flex; }
    }
    .ph__tb-start { display: flex; align-items: center; gap: 0.5rem; flex-shrink: 0; &:empty { display: none; } }
    .ph__filters {
      display: flex; align-items: center; gap: 0.5rem; min-width: 0;
      overflow-x: auto; scrollbar-width: none;
      /* overflow-x obliga a recortar también en vertical: el espacio superior evita que se
         corten las etiquetas flotantes de inputs/selects, y el margen negativo lo compensa. */
      padding: 0.6rem 2px 2px; margin-top: -0.6rem;
      &::-webkit-scrollbar { display: none; }
      &:empty { display: none; }
    }
    /* En la barra los campos no muestran el área de ayuda vacía, para alinearse con los chips. */
    .ph__toolbar ::ng-deep .app-input__footer:not(:has(.app-input__helper)),
    .ph__toolbar ::ng-deep .app-select__footer:not(:has(.app-select__helper)) { display: none; }
    .ph__tb-end { display: flex; align-items: center; gap: 0.5rem; margin-left: auto; flex-shrink: 0; &:empty { display: none; } }

    .ph__divider { display: none; width: 1px; height: 1.5rem; background: var(--mat-sys-outline-variant); flex-shrink: 0; }
    .ph__toolbar:has(.ph__tb-start > *):has(.ph__filters > *) .ph__divider { display: block; }

    /* ---------- Tabs / extra ---------- */
    .ph__tabs, .ph__extra { &:empty { display: none; } }
    .ph__tabs { margin-top: 1.25rem; margin-inline: -0.25rem; }
    .ph__extra { margin-top: 1.25rem; }

    @media (max-width: 640px) {
      :host.app-page-header { padding: 1rem 1rem 0.875rem; }
      .ph__main { flex-wrap: wrap; }
      .ph__actions { margin-left: 0; width: 100%; justify-content: flex-end; }
      .ph__title { font-size: 1.6rem; line-height: 2rem; }
      .ph__toolbar { flex-wrap: wrap; }
      .ph__filters { flex-basis: 100%; order: 3; }
      .ph__divider { display: none !important; }
    }
  `]
})
export class AppPageHeaderComponent {
  title = input<string | null>(null);
  description = input<string | null>(null);
  breadcrumbs = input<HeaderCrumb[]>([]);
  headingLevel = input(1);

  back = input(false);

  variant = input<PageHeaderVariant>('plain');
  density = input<PageHeaderDensity>('comfortable');
  sticky = input(false);
  stickyOffset = input('0px');
  bordered = input(false);
  hide = input<PageHeaderSection[]>([]);

  backClick = output<void>();
  crumbClick = output<HeaderCrumb>();

  hidden(s: PageHeaderSection): boolean {
    return this.hide().includes(s);
  }

  hostClasses = computed(() =>
    [
      `app-page-header--${this.variant()}`,
      `app-page-header--${this.density()}`,
      this.sticky() ? 'app-page-header--sticky' : '',
      this.bordered() ? 'app-page-header--bordered' : '',
    ]
      .filter(Boolean)
      .join(' ')
  );
}