import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, viewChild,
} from '@angular/core';
import { AppButtonComponent } from '@/shared/ui';

let uid = 0;

/**
 * Renderiza código Mermaid con los colores del tema (tokens M3), con zoom y descarga.
 * mermaid se carga bajo demanda (import dinámico): no pesa en el bundle inicial.
 *
 * <app-mermaid-diagram [code]="orgChart" />
 */
@Component({
  selector: 'app-mermaid-diagram',
  imports: [AppButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mmd' },
  template: `
    <div class="mmd__tools" role="toolbar" aria-label="Controles del diagrama">
      <button appButton size="xs" variant="text" icon="remove" aria-label="Alejar" (click)="zoom(-0.15)"></button>
      <button appButton size="xs" variant="text" (click)="reset()" aria-label="Restablecer zoom">{{ pct() }}%</button>
      <button appButton size="xs" variant="text" icon="add" aria-label="Acercar" (click)="zoom(0.15)"></button>
    </div>

    <div class="mmd__viewport" tabindex="0" aria-label="Diagrama (usa scroll o arrastra para moverte)"
         (wheel)="onWheel($event)" (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointerleave)="up()">
      @if (error(); as e) {
        <p class="mmd__error" role="alert">No se pudo renderizar el diagrama: {{ e }}</p>
      } @else if (!svg()) {
        <div class="mmd__skeleton" aria-busy="true"></div>
      }
      <div #canvas class="mmd__canvas" [style.zoom]="scale()"></div>
    </div>
  `,
  styles: `
    :host { display: block; position: relative; }
    .mmd__tools { position: absolute; top: .25rem; right: .25rem; z-index: 1; display: inline-flex; align-items: center;
      background: var(--mat-sys-surface-container-high); border-radius: 9999px; padding: 0 .25rem;
      border: 1px solid var(--mat-sys-outline-variant); }
    .mmd__viewport { overflow: auto; min-height: 16rem; max-height: 34rem; border-radius: 1rem; cursor: grab; outline: none;
      background-image: radial-gradient(color-mix(in srgb, var(--mat-sys-outline) 28%, transparent) 1px, transparent 1px); background-size: 18px 18px; }
    .mmd__viewport:active { cursor: grabbing; }
    .mmd__viewport:focus-visible { outline: 2px solid var(--mat-sys-primary); }
    .mmd__canvas { width: max-content; min-width: 100%;
      display: flex; justify-content: center; padding: 1.5rem; box-sizing: border-box; }
    .mmd__canvas :is(svg) { max-width: none; height: auto; }
    .mmd__skeleton { position: absolute; inset: 1rem; border-radius: 1rem; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--mat-sys-on-surface) 8%, transparent), transparent); background-size: 200% 100%; animation: mmd-sk 1.2s linear infinite; }
    .mmd__error { margin: 1rem; color: var(--mat-sys-error); font-size: .875rem; }
    @keyframes mmd-sk { to { background-position: -200% 0; } }
    @media (prefers-reduced-motion: reduce) { .mmd__skeleton { animation: none; } }
  `,
})
export class AppMermaidDiagramComponent {
  private destroyRef = inject(DestroyRef);
  private canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');

  code = input.required<string>();

  readonly svg = signal('');
  readonly error = signal<string | null>(null);
  readonly scale = signal(1);
  readonly pct = computed(() => Math.round(this.scale() * 100));

  private ready = signal(false);
  private dark = signal(false);
  private run = 0;

  constructor() {
    afterNextRender(() => {
      const mq = matchMedia('(prefers-color-scheme: dark)');
      this.dark.set(mq.matches);
      const h = (e: MediaQueryListEvent) => this.dark.set(e.matches);
      mq.addEventListener('change', h);
      this.destroyRef.onDestroy(() => mq.removeEventListener('change', h));
      this.ready.set(true);
    });

    effect(() => {
      if (!this.ready()) return;
      const code = this.code();
      const dark = this.dark();
      void this.render(code, dark);
    });
  }

  private cssVar(name: string, fallback: string): string {
    const v = getComputedStyle(this.canvas().nativeElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  private async render(code: string, dark: boolean) {
    const my = ++this.run;
    try {
      const { default: mermaid } = await import('mermaid');
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        fontFamily: 'inherit',
        flowchart: { curve: 'basis', htmlLabels: true, padding: 12 },
        themeVariables: {
          darkMode: dark,
          background: 'transparent',
          primaryColor: this.cssVar('--mat-sys-primary-container', '#d6e3ff'),
          primaryTextColor: this.cssVar('--mat-sys-on-primary-container', '#001b3e'),
          primaryBorderColor: this.cssVar('--mat-sys-primary', '#1a5fb4'),
          lineColor: this.cssVar('--mat-sys-outline', '#74777f'),
          secondaryColor: this.cssVar('--mat-sys-secondary-container', '#dbe2f9'),
          tertiaryColor: this.cssVar('--mat-sys-tertiary-container', '#fbd7fc'),
          fontSize: '14px',
        },
      });
      const { svg } = await mermaid.render(`mmd-${uid++}`, code);
      if (my !== this.run) return;
      this.canvas().nativeElement.innerHTML = svg;
      this.svg.set(svg);
      this.error.set(null);
    } catch (e) {
      if (my !== this.run) return;
      this.svg.set('');
      this.canvas().nativeElement.innerHTML = '';
      this.error.set(e instanceof Error ? e.message.split('\n')[0] : 'error de sintaxis');
    }
  }

  zoom(d: number) { this.scale.update((s) => Math.min(2.5, Math.max(0.4, +(s + d).toFixed(2)))); }
  reset() { this.scale.set(1); }

  onWheel(e: WheelEvent) {
    if (!e.ctrlKey) return; // scroll normal mueve; Ctrl+rueda hace zoom
    e.preventDefault();
    this.zoom(e.deltaY < 0 ? 0.1 : -0.1);
  }

  private drag: { x: number; y: number; l: number; t: number; el: HTMLElement } | null = null;
  down(e: PointerEvent) {
    const el = e.currentTarget as HTMLElement;
    this.drag = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, el };
  }
  move(e: PointerEvent) {
    if (!this.drag) return;
    this.drag.el.scrollLeft = this.drag.l - (e.clientX - this.drag.x);
    this.drag.el.scrollTop = this.drag.t - (e.clientY - this.drag.y);
  }
  up() { this.drag = null; }

  /** Descarga el SVG renderizado. */
  download(name = 'organigrama.svg') {
    const svg = this.svg();
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
  }
}
