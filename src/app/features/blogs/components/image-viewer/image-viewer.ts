import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export interface ViewerImage {
  src: string;
  alt: string;
}

/** 100% = la imagen completa ajustada a la pantalla; se permite alejar hasta 25%. */
const FIT_SCALE = 1;
const MIN_SCALE = 0.25;
const MAX_SCALE = 6;
const ZOOM_STEP = 1.5;
const SWIPE_THRESHOLD = 60;

interface Point {
  x: number;
  y: number;
}

/**
 * Visor de imágenes a pantalla completa: galería con las imágenes del
 * documento, zoom (botones, rueda, doble clic, pellizco), arrastre, rotación,
 * miniaturas y atajos de teclado. Usa `<dialog>` modal (capa superior, foco
 * atrapado, Escape para cerrar).
 */
@Component({
  selector: 'app-image-viewer',
  imports: [MatIconModule],
  templateUrl: './image-viewer.html',
  styleUrl: './image-viewer.scss',
  host: { '(window:resize)': 'onResize()' },
})
export class ImageViewerComponent {
  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly imageEl = viewChild<ElementRef<HTMLImageElement>>('viewerImage');

  readonly images = input<ViewerImage[]>([]);
  readonly closed = output<void>();

  readonly index = signal(0);
  readonly scale = signal(1);
  readonly offset = signal<Point>({ x: 0, y: 0 });
  readonly rotation = signal(0);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly dragging = signal(false);
  readonly showThumbnails = signal(true);
  /** Factor extra para que la imagen girada 90°/270° siga cabiendo completa. */
  private readonly rotationFit = signal(1);

  readonly current = computed<ViewerImage | null>(() => this.images()[this.index()] ?? null);
  readonly total = computed(() => this.images().length);
  readonly hasMany = computed(() => this.total() > 1);
  /** Más grande que la pantalla: se puede arrastrar. */
  readonly zoomed = computed(() => this.scale() > FIT_SCALE + 0.01);
  readonly isFit = computed(() => Math.abs(this.scale() - FIT_SCALE) < 0.01 && this.rotation() === 0);
  readonly canZoomOut = computed(() => this.scale() > MIN_SCALE + 0.01);
  readonly zoomPercent = computed(() => `${Math.round(this.scale() * 100)}%`);
  readonly canZoomIn = computed(() => this.scale() < MAX_SCALE - 0.01);
  readonly transform = computed(() => {
    const { x, y } = this.offset();
    const scale = this.scale() * this.rotationFit();
    return `translate(${x}px, ${y}px) scale(${scale}) rotate(${this.rotation()}deg)`;
  });

  /** Elemento que tenía el foco al abrir, para devolvérselo al cerrar. */
  private returnFocus: HTMLElement | null = null;
  private readonly pointers = new Map<number, Point>();
  private dragStart: { pointer: Point; offset: Point } | null = null;
  private pinchStart: { distance: number; scale: number } | null = null;
  private swipeStartX: number | null = null;
  private gestureStart: Point | null = null;
  /** Tras arrastrar o deslizar, el clic resultante no debe cerrar el visor. */
  private suppressClick = false;

  open(index: number): void {
    const dialog = this.dialog()?.nativeElement;
    if (!dialog) return;
    this.returnFocus = this.document.activeElement as HTMLElement | null;
    this.goTo(index);
    if (!dialog.open) dialog.showModal();
  }

  close(): void {
    this.dialog()?.nativeElement.close();
  }

  onDialogClose(): void {
    this.pointers.clear();
    this.returnFocus?.focus?.();
    this.returnFocus = null;
    this.closed.emit();
  }

  /** Clic en el fondo vacío (no en la imagen ni en los controles) cierra. */
  onBackdropClick(event: MouseEvent): void {
    if (this.suppressClick) {
      this.suppressClick = false;
      return;
    }
    const target = event.target as HTMLElement;
    if (target === this.dialog()?.nativeElement || target.classList.contains('image-viewer__stage')) {
      if (!this.zoomed()) this.close();
    }
  }

  goTo(index: number): void {
    const total = this.total();
    if (total === 0) return;
    const next = ((index % total) + total) % total;
    if (this.images()[next]?.src !== this.current()?.src) this.loading.set(true);
    this.index.set(next);
    this.failed.set(false);
    this.resetView();
    queueMicrotask(() => this.scrollActiveThumbnail());
  }

  previous(): void {
    if (this.hasMany()) this.goTo(this.index() - 1);
  }

  next(): void {
    if (this.hasMany()) this.goTo(this.index() + 1);
  }

  onResize(): void {
    if (this.dialog()?.nativeElement.open) this.updateRotationFit();
  }

  onImageLoad(): void {
    this.loading.set(false);
    this.updateRotationFit();
  }

  onImageError(): void {
    this.loading.set(false);
    this.failed.set(true);
  }

  zoomIn(): void {
    this.zoomTo(this.scale() * ZOOM_STEP);
  }

  zoomOut(): void {
    this.zoomTo(this.scale() / ZOOM_STEP);
  }

  /** Vuelve a mostrar la imagen completa, centrada y sin girar. */
  resetView(): void {
    this.scale.set(FIT_SCALE);
    this.offset.set({ x: 0, y: 0 });
    this.rotation.set(0);
    this.rotationFit.set(1);
  }

  rotate(): void {
    this.rotation.update((deg) => (deg + 90) % 360);
    this.offset.set({ x: 0, y: 0 });
    this.updateRotationFit();
  }

  /**
   * Girada 90° o 270°, el ancho y el alto se intercambian: se reduce lo
   * necesario para que siga viéndose completa.
   */
  private updateRotationFit(): void {
    const image = this.imageEl()?.nativeElement;
    const stage = this.stage()?.nativeElement;
    if (!image || !stage || this.rotation() % 180 === 0) {
      this.rotationFit.set(1);
      return;
    }
    // offsetWidth/Height no incluyen el transform: es el tamaño ya ajustado a la pantalla.
    const { offsetWidth: w, offsetHeight: h } = image;
    if (!w || !h) return;
    this.rotationFit.set(Math.min(1, stage.clientWidth / h, stage.clientHeight / w));
  }

  toggleThumbnails(): void {
    this.showThumbnails.update((value) => !value);
  }

  onKeydown(event: KeyboardEvent): void {
    const handlers: Record<string, () => void> = {
      ArrowLeft: () => (this.zoomed() ? this.pan(60, 0) : this.previous()),
      ArrowRight: () => (this.zoomed() ? this.pan(-60, 0) : this.next()),
      ArrowUp: () => this.zoomed() && this.pan(0, 60),
      ArrowDown: () => this.zoomed() && this.pan(0, -60),
      '+': () => this.zoomIn(),
      '=': () => this.zoomIn(),
      '-': () => this.zoomOut(),
      '0': () => this.resetView(),
      f: () => this.resetView(),
      F: () => this.resetView(),
      r: () => this.rotate(),
      R: () => this.rotate(),
      Home: () => this.goTo(0),
      End: () => this.goTo(this.total() - 1),
    };
    const handler = handlers[event.key];
    if (!handler) return;
    // No secuestrar teclas cuando el foco está en un botón (Enter/Espacio siguen funcionando).
    event.preventDefault();
    handler();
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
    this.zoomTo(this.scale() * factor, this.relativePoint(event));
  }

  onDoubleClick(event: MouseEvent): void {
    if (this.zoomed()) this.resetView();
    else this.zoomTo(2.5 / this.rotationFit(), this.relativePoint(event));
  }

  onPointerDown(event: PointerEvent): void {
    if (this.failed()) return;
    // Los botones (flechas) dentro del escenario conservan su clic normal.
    if ((event.target as HTMLElement).closest('button, a')) return;
    if (this.pointers.size === 0) {
      this.gestureStart = { x: event.clientX, y: event.clientY };
      this.suppressClick = false;
    }
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinchStart = { distance: distance(a, b), scale: this.scale() };
      this.dragStart = null;
      this.swipeStartX = null;
      return;
    }
    if (this.zoomed()) {
      this.dragStart = { pointer: { x: event.clientX, y: event.clientY }, offset: this.offset() };
      this.dragging.set(true);
    } else {
      this.swipeStartX = event.clientX;
    }
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.pinchStart && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const ratio = distance(a, b) / this.pinchStart.distance;
      this.zoomTo(this.pinchStart.scale * ratio, this.relativePoint(midpoint(a, b)));
      return;
    }
    if (this.dragStart) {
      this.offset.set(
        this.clampOffset({
          x: this.dragStart.offset.x + event.clientX - this.dragStart.pointer.x,
          y: this.dragStart.offset.y + event.clientY - this.dragStart.pointer.y,
        }),
      );
    }
  }

  onPointerUp(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    if (
      this.gestureStart &&
      Math.hypot(event.clientX - this.gestureStart.x, event.clientY - this.gestureStart.y) > 6
    ) {
      this.suppressClick = true;
    }
    if (this.swipeStartX !== null && this.pointers.size === 1 && !this.zoomed()) {
      const delta = event.clientX - this.swipeStartX;
      if (delta > SWIPE_THRESHOLD) this.previous();
      else if (delta < -SWIPE_THRESHOLD) this.next();
    }
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinchStart = null;
    if (this.pointers.size === 0) {
      this.dragStart = null;
      this.swipeStartX = null;
      this.gestureStart = null;
      this.dragging.set(false);
    }
  }

  fileName(image: ViewerImage): string {
    try {
      const path = new URL(image.src, this.document.baseURI).pathname;
      return decodeURIComponent(path.split('/').pop() || 'imagen');
    } catch {
      return 'imagen';
    }
  }

  private zoomTo(target: number, origin?: Point): void {
    const previous = this.scale();
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, target));
    if (next === previous) return;
    // Mientras la imagen cabe en pantalla se mantiene centrada.
    if (next <= FIT_SCALE) {
      this.scale.set(next);
      this.offset.set({ x: 0, y: 0 });
      return;
    }
    // Mantiene fijo el punto bajo el cursor/dedos mientras cambia la escala.
    const point = origin ?? { x: 0, y: 0 };
    const { x, y } = this.offset();
    const ratio = next / Math.max(previous, FIT_SCALE);
    this.scale.set(next);
    this.offset.set(
      this.clampOffset({ x: point.x - (point.x - x) * ratio, y: point.y - (point.y - y) * ratio }),
    );
  }

  private pan(dx: number, dy: number): void {
    const { x, y } = this.offset();
    this.offset.set(this.clampOffset({ x: x + dx, y: y + dy }));
  }

  /** Evita arrastrar la imagen completamente fuera de la vista. */
  private clampOffset(point: Point): Point {
    const stage = this.stage()?.nativeElement;
    if (!stage) return point;
    const extra = Math.max(0, this.scale() - FIT_SCALE);
    const limitX = (stage.clientWidth * extra) / 2 + stage.clientWidth * 0.1;
    const limitY = (stage.clientHeight * extra) / 2 + stage.clientHeight * 0.1;
    return {
      x: Math.min(limitX, Math.max(-limitX, point.x)),
      y: Math.min(limitY, Math.max(-limitY, point.y)),
    };
  }

  /** Coordenadas relativas al centro del escenario. */
  private relativePoint(point: Point | MouseEvent): Point {
    const stage = this.stage()?.nativeElement;
    const x = 'clientX' in point ? point.clientX : point.x;
    const y = 'clientY' in point ? point.clientY : point.y;
    if (!stage) return { x: 0, y: 0 };
    const rect = stage.getBoundingClientRect();
    return { x: x - rect.left - rect.width / 2, y: y - rect.top - rect.height / 2 };
  }

  private scrollActiveThumbnail(): void {
    const dialog = this.dialog()?.nativeElement;
    dialog
      ?.querySelector<HTMLElement>('.image-viewer__thumb--active')
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y) || 1;
}

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
