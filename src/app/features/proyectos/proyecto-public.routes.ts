import { Routes } from '@angular/router';

function sharedProyectoReader() {
  return import('./pages/proyecto-shared-reader-page/proyecto-shared-reader').then(
    (module) => module.ProyectoSharedReaderPage,
  );
}

export const PROYECTO_PUBLIC_ROUTES: Routes = [
  {
    path: 'compartido/:token',
    loadComponent: sharedProyectoReader,
    data: { title: 'Proyecto compartido', mode: 'link' },
    title: 'Proyecto compartido',
  },
  {
    path: 'invitacion/:token',
    loadComponent: sharedProyectoReader,
    data: { title: 'Proyecto compartido', mode: 'invitation' },
    title: 'Proyecto compartido',
  },
];
