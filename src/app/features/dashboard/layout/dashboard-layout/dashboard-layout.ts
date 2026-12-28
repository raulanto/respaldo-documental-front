import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatDialog } from '@angular/material/dialog';

import { DashboardLayoutComponent } from '@shared/layout/dashboard-layout/dashboard-layout.component';
import { FooterComponent } from '@shared/components/footer/footer.component';
import { ProfileCardComponent } from '@shared/components/profile-card/profile-card.component';
import {
    NavMenuComponent,
    NavSection,
    NavItem,
} from '@shared/components/nav-menu/nav-menu.component';
import {
    AppButtonComponent,
    AppMenuComponent,
    AppMenuTriggerDirective,
    ToastService,
    type MenuItem,
} from '@shared/ui';

import { ThemeService } from '@core/services/theme.service';
import { AuthStore } from '@core/store/auth.store';
import { ADMIN_MANAGEMENT_PERMISSIONS } from '@core/models/auth.model';
import { BLOG_PERMISSIONS } from '../../../blogs/models/blog-permissions';
import type { BlogCategory } from '../../../blogs/models/blog.models';
import { BLOG_CATEGORY_CREATE_LABELS, blogCategoryIcon } from '../../../blogs/models/blog.models';
import { BlogCountsService } from '../../../blogs/services/blog-counts.service';
import { PROYECTO_PERMISSIONS } from '@/features/proyectos/models/proyecto-permissions';
import { GlobalSearchDialogComponent } from '@shared/components/global-search-dialog/global-search-dialog.component';
import { SidenavService } from '@shared/services/sidenav.service';
import { AnalistaSidenavService } from '@shared/services/analista-sidenav.service';
import { GlobalSidenavService } from '@shared/services/global-sidenav.service';
import { PortalModule } from '@angular/cdk/portal';

import { DarkBtn } from '@shared/components/dark-btn/dark-btn';

/** Mismo orden/agrupación que `navSections`: Circulares, Rector, Manuales, Operativos. */
const CREATE_CATEGORY_GROUPS: { title?: string; categories: BlogCategory[] }[] = [
    { categories: ['CIRCULARES'] },
    { title: 'Rector', categories: ['POLITICAS', 'LINEAMIENTOS', 'CODIGOS', 'REGLAMENTOS'] },
    { categories: ['MANUALES'] },
    { title: 'Operativos', categories: ['PROCEDIMIENTOS', 'GUIAS', 'PLANES', 'PROGRAMAS'] },
];

/** Sección del menú → categoría cuyo total se muestra como badge (`GET /blogs/conteos`). */
const SECTION_CATEGORIES: Record<string, BlogCategory> = {
    '/dashboard/circulares': 'CIRCULARES',
    '/dashboard/politicas': 'POLITICAS',
    '/dashboard/lineamientos': 'LINEAMIENTOS',
    '/dashboard/codigos': 'CODIGOS',
    '/dashboard/reglamentos': 'REGLAMENTOS',
    '/dashboard/manuales': 'MANUALES',
    '/dashboard/procedimientos': 'PROCEDIMIENTOS',
    '/dashboard/guias': 'GUIAS',
    '/dashboard/planes': 'PLANES',
    '/dashboard/programas': 'PROGRAMAS',
};

function formatCount(total: number): string {
    return total > 99 ? '99+' : String(total);
}

const ADMIN_PAGE_PERMISSIONS = [
    ADMIN_MANAGEMENT_PERMISSIONS.users,
    ADMIN_MANAGEMENT_PERMISSIONS.areas,
    ADMIN_MANAGEMENT_PERMISSIONS.roles,
];

@Component({
    selector: 'app-feature-dashboard-layout',
    standalone: true,
    imports: [
        CommonModule,
        RouterOutlet,
        DashboardLayoutComponent,
        FooterComponent,
        ProfileCardComponent,
        NavMenuComponent,
        MatIconModule,
        MatButtonModule,
        MatTooltipModule,
        MatSidenavModule,
        PortalModule,
        DarkBtn,
        AppButtonComponent,
        AppMenuComponent,
        AppMenuTriggerDirective,
    ],
    templateUrl: './dashboard-layout.html',
    styleUrl: './dashboard-layout.css',
})
export class DashboardLayout {
    public themeService = inject(ThemeService);
    public authStore = inject(AuthStore);
    public sidenavService = inject(SidenavService);
    public analistaSidenavService = inject(AnalistaSidenavService);
    public globalSidenav = inject(GlobalSidenavService);

    private router = inject(Router);
    private activatedRoute = inject(ActivatedRoute);
    private blogCounts = inject(BlogCountsService);
    private dialog = inject(MatDialog);
    private toast = inject(ToastService);

    public pageTitle = 'Dashboard';

    openGlobalSearch(): void {
        this.dialog.open(GlobalSearchDialogComponent, {
            width: 'min(34rem, calc(100vw - 2rem))',
            autoFocus: false,
            position: { top: '8rem' },
        });
    }

    /** Opciones del botón "Nuevo" del sidenav: una por categoría + crear proyecto, según permisos. */
    public createMenuItems = computed<MenuItem[]>(() => {
        const items: MenuItem[] = [];
        if (this.authStore.hasPermission(BLOG_PERMISSIONS.create)) {
            for (const group of CREATE_CATEGORY_GROUPS) {
                if (group.title) items.push({ type: 'label', label: group.title });
                for (const category of group.categories) {
                    items.push({
                        label: BLOG_CATEGORY_CREATE_LABELS[category] ?? 'Crear contenido',
                        icon: blogCategoryIcon(category),
                        command: () => this.openCreateDocument(category),
                    });
                }
            }
        }
        if (this.authStore.hasPermission(PROYECTO_PERMISSIONS.crear)) {
            if (items.length > 0) items.push({ type: 'divider' });
            items.push({
                label: 'Crear proyecto',
                icon: 'folder_special',
                command: () => this.openCreateProyecto(),
            });
        }
        return items;
    });

    /** Paso 1 del flujo de creación: pide el título antes de abrir el editor con `?titulo=` precargado. */
    openCreateDocument(category: BlogCategory): void {
        void import('@/features/blogs/components/create-document-dialog/create-document-dialog').then(
            ({ CreateDocumentDialogComponent }) => {
                this.dialog
                    .open(CreateDocumentDialogComponent, {
                        width: '28rem',
                        maxWidth: 'calc(100vw - 1rem)',
                        data: { heading: BLOG_CATEGORY_CREATE_LABELS[category] ?? 'Nuevo documento' },
                    })
                    .afterClosed()
                    .subscribe((titulo) => {
                        if (!titulo) return;
                        void this.router.navigate(['/dashboard/blogs/nuevo', category], {
                            queryParams: { titulo },
                        });
                    });
            },
        );
    }

    openCreateProyecto(): void {
        void import('@/features/proyectos/pages/proyectos-list-page/proyectos-list').then(
            ({ CreateProyectoDialogComponent }) => {
                this.dialog
                    .open(CreateProyectoDialogComponent, { width: '28rem', maxWidth: 'calc(100vw - 1rem)' })
                    .afterClosed()
                    .subscribe((created) => {
                        if (!created) return;
                        this.toast.success('Proyecto creado.');
                        void this.router.navigate(['/dashboard/proyectos', created.id]);
                    });
            },
        );
    }

    public navSections = computed<NavSection[]>(() => this.withCategoryBadges([
        // ── Inicio ──────────────────────────────────────────
        {
            items: [
                {
                    path: '/dashboard/home',
                    icon: 'home',
                    animatedIcon: 'i-house',
                    label: 'Inicio',
                },
            ],
        },
        {
            items: [
                {
                    path: '/dashboard/proyectos',
                    icon: 'folder_special',
                    label: 'Proyectos',
                },
            ],
        },
        {
            items: [
                {
                    path: '/dashboard/circulares',
                    icon: 'campaign',
                    animatedIcon: 'i-bell-ring',
                    label: 'Circulares',
                },
            ],
        },
        // ── Documentos ──────────────────────────────────────
        {
            title: 'Rector',
            collapsible: true,
            expanded: true,
            items: [
                {
                    path: '/dashboard/politicas',
                    icon: 'gavel',
                    animatedIcon: 'i-gavel',
                    label: 'Políticas',
                },
                {
                    path: '/dashboard/lineamientos',
                    icon: 'fact_check',
                    animatedIcon: 'i-folder-kanban',
                    label: 'Lineamientos',
                },
                {
                    path: '/dashboard/codigos',
                    icon: 'balance',
                    animatedIcon: 'i-file-pen',
                    label: 'Códigos',
                },
                {
                    path: '/dashboard/reglamentos',
                    icon: 'rule',
                    animatedIcon: 'i-archive',
                    label: 'Reglamentos',
                },
            ],
        },
        {
            items: [
                {
                    path: '/dashboard/manuales',
                    icon: 'menu_book',
                    animatedIcon: 'i-book-open-text',
                    label: 'Manuales',
                },
            ],
        },
        {
            title: 'Operativos',
            collapsible: true,
            expanded: true,
            items: [
                {
                    path: '/dashboard/procedimientos',
                    icon: 'account_tree',
                    animatedIcon: 'i-layers',
                    label: 'Procedimientos',
                },
                {
                    path: '/dashboard/guias',
                    icon: 'explore',
                    animatedIcon: 'i-search',
                    label: 'Guías',
                },
                {
                    path: '/dashboard/planes',
                    icon: 'flag',
                    animatedIcon: 'i-chart-bar',
                    label: 'Planes',
                },
                {
                    path: '/dashboard/programas',
                    icon: 'event_note',
                    animatedIcon: 'i-clipboard-list',
                    label: 'Programas',
                },
            ],
        },
        // ── Flujo Documental ────────────────────────────────
        ...(this.authStore.hasPermission(BLOG_PERMISSIONS.approve) ||
        this.authStore.hasPermission(BLOG_PERMISSIONS.viewDocumentReview)
            ? [
                  {
                      title: 'Flujo Documental',
                      collapsible: true,
                      expanded: false,
                      items: [
                          {
                              path: this.authStore.hasPermission(BLOG_PERMISSIONS.approve)
                                  ? '/dashboard/blogs/pendientes-validacion'
                                  : '/dashboard/revision/aprobados',
                              icon: 'rate_review',
                              animatedIcon: 'i-clipboard-list',
                              label: 'En Revisión',
                              children: [
                                  ...(this.authStore.hasPermission(BLOG_PERMISSIONS.approve)
                                      ? [
                                            {
                                                path: '/dashboard/blogs/pendientes-validacion',
                                                label: 'Pendientes',
                                                animatedIcon: 'i-clock',
                                            },
                                        ]
                                      : []),
                                  ...(this.authStore.hasPermission(BLOG_PERMISSIONS.viewAll) ||
                                  this.authStore.hasPermission(BLOG_PERMISSIONS.viewDocumentReview)
                                      ? [
                                            {
                                                path: '/dashboard/revision/aprobados',
                                                label: 'Aprobados',
                                                animatedIcon: 'i-circle-check',
                                            },
                                            {
                                                path: '/dashboard/revision/rechazados',
                                                label: 'Rechazados',
                                                icon: 'cancel',
                                            },
                                        ]
                                      : []),
                              ],
                          } as NavItem,
                      ] as NavItem[],
                  },
              ]
            : []),

        ...(this.authStore.hasPermission(BLOG_PERMISSIONS.reviewGroups) ||
        this.authStore.hasPermission(BLOG_PERMISSIONS.edit)
            ? [
                  {
                      title: 'Administración documental',
                      collapsible: true,
                      expanded: false,
                      items: [
                          ...(this.authStore.hasPermission(BLOG_PERMISSIONS.reviewGroups)
                              ? [
                                    {
                                        path: '/dashboard/grupos-revision',
                                        icon: 'groups',
                                        animatedIcon: 'i-users',
                                        label: 'Grupos de revisión',
                                    },
                                ]
                              : []),
                          ...(this.authStore.hasPermission(BLOG_PERMISSIONS.edit)
                              ? [
                                    {
                                        path: '/dashboard/blogs/plantillas',
                                        icon: 'palette',
                                        animatedIcon: 'i-palette',
                                        label: 'Plantillas',
                                    },
                                ]
                              : []),
                      ] as NavItem[],
                  },
              ]
            : []),

        // ── Administración ──────────────────────────────────
        ...(ADMIN_PAGE_PERMISSIONS.some((permission) => this.authStore.hasPermission(permission))
            ? [
                  {
                      title: 'Administración',
                      collapsible: true,
                      expanded: false,
                      items: [
                          {
                              path: '/dashboard/usuarios',
                              icon: 'manage_accounts',
                              animatedIcon: 'i-user-cog',
                              label: 'Usuarios y Permisos',
                          },
                          {
                              path: '/dashboard/configuracion',
                              icon: 'settings',
                              animatedIcon: 'i-settings',
                              label: 'Configuración',
                          },
                      ] as NavItem[],
                  },
              ]
            : []),
    ]));

    /**
     * Agrega a cada sección documental el total de su categoría y, a los grupos con título
     * (Rector, Operativos), la suma de sus secciones. Sin conteo (sin permiso o sin respuesta) no hay badge.
     */
    private withCategoryBadges(sections: NavSection[]): NavSection[] {
        const counts = this.blogCounts.byCategory();
        return sections.map((section) => {
            let sectionTotal = 0;
            let sectionHasCounts = false;
            const items = section.items.map((item) => {
                const category = SECTION_CATEGORIES[item.path];
                const total = category === undefined ? undefined : counts[category];
                if (total === undefined) return item;
                sectionTotal += total;
                sectionHasCounts = true;
                return {
                    ...item,
                    badge: formatCount(total),
                    badgeColor: total > 0 ? 'primary' : 'neutral',
                } satisfies NavItem;
            });
            return {
                ...section,
                items,
                ...(section.title && sectionHasCounts ? { badge: formatCount(sectionTotal) } : {}),
            };
        });
    }

    // public NavSectionDashboard: NavSection[]=[
    //   {
    //     title: 'Inicio',
    //   }
    // ]

    ngOnInit() {
        this.updateTitle();
        this.blogCounts.refresh(true);
        this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
            this.updateTitle();
            // Al crear, editar o borrar se navega: así los badges se actualizan sin recargar la página.
            this.blogCounts.refresh();
        });
    }

    private updateTitle() {
        let route = this.activatedRoute;
        while (route.firstChild) {
            route = route.firstChild;
        }
        route.data.subscribe((data) => {
            this.pageTitle = data['breadcrumb'] || 'Resguardo Documental';
        });
    }
}
