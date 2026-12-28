import { Routes } from '@angular/router';
import { provideBlogMarkdown } from './components/markdown-preview.providers/markdown-preview.providers';

function blogReader() {
  return import('./pages/blog-reader-page/blog-reader').then((module) => module.BlogReaderPage);
}

function sharedBlogReader() {
  return import('./pages/blog-shared-reader-page/blog-shared-reader').then(
    (module) => module.BlogSharedReaderPage,
  );
}

export const BLOG_PUBLIC_ROUTES: Routes = [
  {
    path: 'compartido/:token',
    providers: provideBlogMarkdown(),
    loadComponent: sharedBlogReader,
    data: { title: 'Documento compartido', mode: 'link' },
    title: 'Documento compartido',
  },
  {
    path: 'invitacion/:token',
    providers: provideBlogMarkdown(),
    loadComponent: sharedBlogReader,
    data: { title: 'Documento compartido', mode: 'invitation' },
    title: 'Documento compartido',
  },
  {
    path: ':slug',
    providers: provideBlogMarkdown(),
    loadComponent: blogReader,
    data: { title: 'Blog' },
    title: 'Blog',
  },
];
