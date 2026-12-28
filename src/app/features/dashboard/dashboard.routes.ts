import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';
import { ADMIN_MANAGEMENT_PERMISSIONS } from '@core/models/auth.model';
import { BLOG_PERMISSIONS } from '@/features/blogs/models/blog-permissions';
import type { BlogCategory } from '@/features/blogs/models/blog.models';

function documentSectionRoutes(
    path: string,
    category: BlogCategory,
    sectionLabel: string,
    extraPermissions: string[] = [],
): Routes {
    const listRoute = (view: 'recientes' | 'todos'): Routes[number] => ({
        path: view,
        canActivate: [permissionGuard],
        data: {
            permission: [
                BLOG_PERMISSIONS.view,
                BLOG_PERMISSIONS.viewAll,
                BLOG_PERMISSIONS.create,
                ...extraPermissions,
            ],
            category,
        },
        loadComponent: () =>
            import('@/features/blogs/pages/blog-list-page/blog-list').then(
                (module) => module.BlogListPage,
            ),
        // El menú entra directo a "todos"; ese es el título principal de la sección.
        title: view === 'todos' ? sectionLabel : `${sectionLabel} recientes`,
    });

    return [
        {
            path,
            children: [
                { path: '', redirectTo: 'todos', pathMatch: 'full' },
                listRoute('recientes'),
                listRoute('todos'),
            ],
        },
    ];
}

export const DASHBOARD_ROUTES: Routes = [
    ...documentSectionRoutes('circulares', 'CIRCULARES', 'Circulares', [BLOG_PERMISSIONS.viewCirculares]),
    ...documentSectionRoutes('manuales', 'MANUALES', 'Manuales', [BLOG_PERMISSIONS.viewManuales]),
    ...documentSectionRoutes('procedimientos', 'PROCEDIMIENTOS', 'Procedimientos', [BLOG_PERMISSIONS.viewProcedimientos]),
    ...documentSectionRoutes('politicas', 'POLITICAS', 'Políticas', [BLOG_PERMISSIONS.viewPoliticas]),
    ...documentSectionRoutes('codigos', 'CODIGOS', 'Códigos', [BLOG_PERMISSIONS.viewCodigos]),
    ...documentSectionRoutes('reglamentos', 'REGLAMENTOS', 'Reglamentos', [BLOG_PERMISSIONS.viewReglamentos]),
    ...documentSectionRoutes('lineamientos', 'LINEAMIENTOS', 'Lineamientos', [BLOG_PERMISSIONS.viewLineamientos]),
    ...documentSectionRoutes('guias', 'GUIAS', 'Guías', [BLOG_PERMISSIONS.viewGuias]),
    ...documentSectionRoutes('planes', 'PLANES', 'Planes', [BLOG_PERMISSIONS.viewPlanes]),
    ...documentSectionRoutes('programas', 'PROGRAMAS', 'Programas', [BLOG_PERMISSIONS.viewProgramas]),
    {
        path: 'blogs',
        loadChildren: () => import('@/features/blogs/blogs.routes').then((m) => m.BLOGS_ROUTES),
    },
    {
        path: 'proyectos',
        loadChildren: () => import('@/features/proyectos/proyectos.routes').then((m) => m.PROYECTOS_ROUTES),
    },
    {
        path: 'grupos-revision',
        canActivate: [permissionGuard],
        data: {
            permission: BLOG_PERMISSIONS.reviewGroups,
            breadcrumb: 'Grupos de revisión',
        },
        loadComponent: () =>
            import('@/features/blogs/pages/review-groups-page/review-groups').then(
                (module) => module.ReviewGroupsPage,
            ),
        title: 'Grupos de revisión',
    },
    {
        path: 'revision/aprobados',
        canActivate: [permissionGuard],
        data: {
            permission: [BLOG_PERMISSIONS.viewAll, BLOG_PERMISSIONS.viewDocumentReview],
            approvalStatus: 'approved',
            breadcrumb: 'Documentos aprobados',
        },
        loadComponent: () =>
            import('@/features/blogs/pages/review-status-page/review-status').then(
                (module) => module.ReviewStatusPage,
            ),
        title: 'Documentos aprobados',
    },
    {
        path: 'revision/rechazados',
        canActivate: [permissionGuard],
        data: {
            permission: [BLOG_PERMISSIONS.viewAll, BLOG_PERMISSIONS.viewDocumentReview],
            approvalStatus: 'rejected',
            breadcrumb: 'Documentos rechazados',
        },
        loadComponent: () =>
            import('@/features/blogs/pages/review-status-page/review-status').then(
                (module) => module.ReviewStatusPage,
            ),
        title: 'Documentos rechazados',
    },
    {
        path: 'home',
        loadComponent: () => import('./pages/home/home').then((c) => c.HomePage),
        title: 'Inicio',
    },

    {
        path: 'usuarios',
        canActivate: [permissionGuard],
        data: {
            permission: [
                ADMIN_MANAGEMENT_PERMISSIONS.users,
                ADMIN_MANAGEMENT_PERMISSIONS.areas,
                ADMIN_MANAGEMENT_PERMISSIONS.roles,
            ],
            breadcrumb: 'Usuarios, roles y permisos',
        },
        loadComponent: () => import('./pages/admin-users/admin-users').then((c) => c.AdminUsers),
        title: 'Usuarios, roles y permisos',
    },
    {
        path: 'usuarios/nuevo',
        canActivate: [permissionGuard],
        data: { permission: ADMIN_MANAGEMENT_PERMISSIONS.users, breadcrumb: 'Crear usuario' },
        loadComponent: () => import('./pages/admin-users/create-user').then((c) => c.CreateUser),
        title: 'Crear usuario',
    },
    {
        path: 'roles',
        redirectTo: 'usuarios',
        pathMatch: 'full',
    },
    {
        path: 'permissions',
        redirectTo: 'usuarios',
        pathMatch: 'full',
    },

    {
        path: '',
        redirectTo: 'home',
        pathMatch: 'full',
    },
];
