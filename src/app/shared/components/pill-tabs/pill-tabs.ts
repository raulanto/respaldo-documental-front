import {
    AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    DOCUMENT,
    ElementRef,
    computed,
    inject,
    input,
    model,
} from '@angular/core';
import { AppButtonComponent } from '@/shared/ui';

export interface TabItem {
    id: string;
    label: string;
    icon?: string;
}

@Component({
    selector: 'app-pill-tabs',
    imports: [AppButtonComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { 
        '[class.pt--sticky]': 'sticky()', 
        '[style.--pt-top.px]': 'stickyTop()' 
    },
    template: `
        <nav class="pt" [class]="alignmentClass()" [attr.aria-label]="ariaLabel()">
            @for (tab of tabs(); track tab.id) {
                <button
                    appButton
                    class="pt__tab"
                    size="lg"
                    [variant]="activeTabId() === tab.id ? 'tonal' : 'text'"
                    [color]="activeTabId() === tab.id ? 'primary' : 'secondary'"
                    [icon]="tab.icon ?? null"
                    [attr.aria-current]="activeTabId() === tab.id ? 'true' : null"
                    (click)="go(tab.id)"
                >{{ tab.label }}</button>
            }
        </nav>
    `,
    styles: `
        :host {
            display: block;
        }
        :host(.pt--sticky) {
            position: sticky;
            top: var(--pt-top, 0px);
            z-index: 20;
        }
        .pt {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            width: 100%;
            padding: 0.35rem;
            box-sizing: border-box;
            border-radius: 9999px;
            background: var(--mat-sys-surface);
            overflow-x: auto;
            scrollbar-width: none;
        }
        .pt::-webkit-scrollbar {
            display: none;
        }
        .pt.justify-start {
            justify-content: flex-start;
        }
        .pt.justify-center {
            justify-content: center;
        }
        .pt.justify-end {
            justify-content: flex-end;
        }
        .pt__tab {
            flex-shrink: 0;
            white-space: nowrap;
            padding-inline: 1.25rem;
            font-weight: 500;
        }
    `,
})
export class PillTabs implements AfterViewInit {
    private doc = inject(DOCUMENT);
    private destroyRef = inject(DestroyRef);
    private hostRef = inject(ElementRef<HTMLElement>);

    tabs = input.required<TabItem[]>();
    activeTabId = model.required<string>();
    align = input<'start' | 'center' | 'end'>('center');
    ariaLabel = input('Secciones de la página');

    sticky = input(false);
    stickyTop = input(0);

    readonly alignmentClass = computed(() => `justify-${this.align()}`);

    ngAfterViewInit() {
        const rootWindow = this.doc.defaultView;
        if (!rootWindow) return;

        const io = new IntersectionObserver(
            (entries) => {
                const vis = entries
                    .filter((e) => e.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
                if (vis && vis.target.id !== this.activeTabId()) {
                    this.activeTabId.set(vis.target.id);
                }
            },
            { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.25, 0.5] }
        );

        this.tabs().forEach((s) => {
            const el = this.doc.getElementById(s.id);
            if (el) io.observe(el);
        });

        this.destroyRef.onDestroy(() => io.disconnect());
    }

    go(id: string) {
        this.activeTabId.set(id);
        const el = this.doc.getElementById(id);
        if (el) {
            el.scrollIntoView({
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                block: 'start',
            });
        }
    }
}