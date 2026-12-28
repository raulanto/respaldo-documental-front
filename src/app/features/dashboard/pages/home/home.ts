import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  AppBadgeComponent,
  AppButtonComponent,
  AppCardComponent,
  AppPageHeaderComponent,
  ToastService,
} from '@/shared/ui';
import { AppMermaidDiagramComponent } from '@shared/components/mermaid-diagram.component';
import { DEFAULT_HOME_CONTENT, HomeContent } from './home.content';
import { PillTabs, TabItem } from '@shared/components/pill-tabs/pill-tabs';
type SectionId = 'identidad' | 'valores' | 'organigrama';

@Component({
  selector: 'app-home',
  imports: [
    AppPageHeaderComponent,
    AppCardComponent,
    AppButtonComponent,
    AppBadgeComponent,
    PillTabs,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomePage implements AfterViewInit {
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  content = input<HomeContent | undefined>(DEFAULT_HOME_CONTENT);
  /** Nombre del usuario para el saludo (opcional). */
  userName = input<string | null>(null);
  activeTab = signal<string>('buttons');
  private diagram = viewChild(AppMermaidDiagramComponent);

  readonly pageContent = computed(() => this.content() ?? DEFAULT_HOME_CONTENT);
  readonly sections: TabItem[] = [
    { id: 'identidad', label: 'Misión y visión', icon: 'flag' },
    { id: 'valores', label: 'Valores', icon: 'diamond' },
    { id: 'organigrama', label: 'Organigrama', icon: 'account_tree' },
  ];
    readonly sectionsd: { id: SectionId; label: string; icon: string }[] = [
    { id: 'identidad', label: 'Misión y visión', icon: 'flag' },
    { id: 'valores', label: 'Valores', icon: 'diamond' },
    { id: 'organigrama', label: 'Organigrama', icon: 'account_tree' },
  ];
  active = signal<SectionId>('identidad');
  selectedValue = signal(0);
  showCode = signal(false);

  readonly greeting = computed(() => {
    return "BIENVENIDO A TU PORTAL";
  });
  readonly current = computed(
    () =>
      this.pageContent().values[this.selectedValue()] ??
      this.pageContent().values[0],
  );

  ngAfterViewInit() {
    // Resalta la pestaña de la sección visible
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (vis) this.active.set(vis.target.id as SectionId);
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.25, 0.5] },
    );
    this.sections.forEach((s) => {
      const el = this.host.querySelector('#' + s.id);
      if (el) io.observe(el);
    });
    this.destroyRef.onDestroy(() => io.disconnect());
  }

  go(id: SectionId) {
    this.active.set(id);
    this.host
      .querySelector('#' + id)
      ?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
  }

  async copyCode() {
    try {
      await navigator.clipboard.writeText(this.pageContent().orgChart);
      this.toast.success('Código Mermaid copiado');
    } catch {
      this.toast.error('No se pudo copiar');
    }
  }

  download() {
    this.diagram()?.download();
  }
}
