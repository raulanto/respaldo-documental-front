import { Routes } from '@angular/router';
import { authGuard } from '@core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () => import('@/features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'blogs',
    canActivate: [authGuard],
    loadChildren: () => import('@/features/blogs/blogs.routes').then((m) => m.BLOGS_ROUTES),
  },
  {
    // Lector público (enlaces, invitaciones y slug): layout propio, sin el panel ni sesión obligatoria.
    path: 'blog',
    loadComponent: () =>
      import('@/features/blogs/layout/public-reader-layout/public-reader-layout').then(
        (m) => m.PublicReaderLayout,
      ),
    loadChildren: () => import('@/features/blogs/blog-public.routes').then((m) => m.BLOG_PUBLIC_ROUTES),
  },
  {
    // Lector público de proyectos (enlace compartido), mismo layout que el de blogs.
    path: 'proyecto',
    loadComponent: () =>
      import('@/features/blogs/layout/public-reader-layout/public-reader-layout').then(
        (m) => m.PublicReaderLayout,
      ),
    loadChildren: () =>
      import('@/features/proyectos/proyecto-public.routes').then((m) => m.PROYECTO_PUBLIC_ROUTES),
  },
  {
    // Enlaces generados cuando `UrlFrontend` incluía `/dashboard`.
    path: 'dashboard/proyecto/compartido/:token',
    redirectTo: 'proyecto/compartido/:token',
  },
  {
    // Ruta anterior de invitaciones: ahora se leen con su token en el lector público.
    path: 'invitaciones/:token',
    redirectTo: 'blog/invitacion/:token',
  },
  {
    // Enlaces generados cuando `UrlFrontend` incluía `/dashboard`: se llevan al lector público
    // antes de que el guard del panel pida sesión.
    path: 'dashboard/blog/compartido/:token',
    redirectTo: 'blog/compartido/:token',
  },
  {
    path: 'dashboard/blog/invitacion/:token',
    redirectTo: 'blog/invitacion/:token',
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],

    loadComponent: () => import('@/features/dashboard/layout/dashboard-layout/dashboard-layout').then(m => m.DashboardLayout),
    title: 'Inicio',
    children: [
      {
        path: '',
        loadChildren: () => import('./features/dashboard/dashboard.routes').then(m => m.DASHBOARD_ROUTES)
      }
    ],
  },
  {
    path: '',
    redirectTo: 'auth',
    pathMatch: 'full',
  },
];
