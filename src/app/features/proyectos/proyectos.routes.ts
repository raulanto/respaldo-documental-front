import { Routes } from '@angular/router';

export const PROYECTOS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/proyectos-list-page/proyectos-list').then((module) => module.ProyectosListPage),
    data: { title: 'Proyectos', breadcrumb: 'Proyectos' },
    title: 'Proyectos',
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./pages/proyecto-detail-page/proyecto-detail').then((module) => module.ProyectoDetailPage),
    data: { title: 'Proyecto', breadcrumb: 'Proyecto' },
    title: 'Proyecto',
  },
];
