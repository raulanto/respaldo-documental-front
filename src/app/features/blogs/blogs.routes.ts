import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { Routes } from '@angular/router';
import { authInterceptor } from '@core/interceptors/auth.interceptor';
import { permissionGuard } from '@core/guards/permission.guard';
import { refreshInterceptor } from '@core/interceptors/refresh.interceptor';
import { provideBlogMarkdown } from '@/features/blogs/components/markdown-preview.providers/markdown-preview.providers';
import { blogEditorCanDeactivate } from './guards/blog-editor.guard';
import { BLOG_PERMISSIONS } from './models/blog-permissions';
import { MediaApi } from './services/media.api';

function blogList() {
    return import('./pages/blog-list-page/blog-list').then((module) => module.BlogListPage);
}

function blogEditor() {
    return import('./pages/blog-editor-page/blog-editor').then(
        (module) => module.BlogEditorComponent,
    );
}

function blogReader() {
    return import('./pages/blog-reader-page/blog-reader').then((module) => module.BlogReaderPage);
}

function templateSettings() {
    return import('./pages/template-settings-page/template-settings').then(
        (module) => module.TemplateSettingsPage,
    );
}

function blogEditorProviders() {
    return [
        ...provideBlogMarkdown(),
        // FetchBackend does not emit upload progress events; keep XHR scoped to editor routes.
        provideHttpClient(withXhr(), withInterceptors([authInterceptor, refreshInterceptor])),
        MediaApi,
    ];
}

export const BLOGS_ROUTES: Routes = [
    {
        path: '',
        canActivate: [permissionGuard],
        data: {
            permission: [BLOG_PERMISSIONS.view, BLOG_PERMISSIONS.create],
            title: 'Mis blogs',
            breadcrumb: 'Mis blogs',
        },
        loadComponent: blogList,
        title: 'Mis blogs',
    },
    {
        path: 'nuevo/:categoria',
        providers: blogEditorProviders(),
        canActivate: [permissionGuard],
        canDeactivate: [blogEditorCanDeactivate],
        data: {
            permission: BLOG_PERMISSIONS.create,
            title: 'Crear documento',
            breadcrumb: 'Crear documento',
        },
        loadComponent: blogEditor,
        title: 'Crear documento',
    },
    {
        path: 'nuevo',
        providers: blogEditorProviders(),
        canActivate: [permissionGuard],
        canDeactivate: [blogEditorCanDeactivate],
        data: {
            permission: BLOG_PERMISSIONS.create,
            title: 'Crear blog',
            breadcrumb: 'Crear blog',
        },
        loadComponent: blogEditor,
        title: 'Crear blog',
    },
    {
        path: 'pendientes-validacion/:blogId/versiones/:versionId',
        providers: provideBlogMarkdown(),
        data: {
            title: 'Revisar documento',
            breadcrumb: 'Revisar documento',
        },
        loadComponent: () =>
            import('./pages/version-review-page/version-review').then(
                (module) => module.VersionReviewPage,
            ),
        title: 'Revisar documento',
    },
    {
        path: 'pendientes-validacion',
        providers: provideBlogMarkdown(),
        data: {
            title: 'Pendientes de validación',
            breadcrumb: 'Pendientes de validación',
        },
        loadComponent: () =>
            import('./pages/pending-validation-page/pending-validation').then(
                (module) => module.PendingValidationPage,
            ),
        title: 'Pendientes de validación',
    },
    {
        path: 'plantillas',
        providers: provideBlogMarkdown(),
        canActivate: [permissionGuard],
        data: {
            permission: BLOG_PERMISSIONS.edit,
            title: 'Plantillas de documento',
            breadcrumb: 'Plantillas',
        },
        loadComponent: templateSettings,
        title: 'Plantillas de documento',
    },
    {
        path: ':id/editar',
        providers: blogEditorProviders(),
        canActivate: [permissionGuard],
        canDeactivate: [blogEditorCanDeactivate],
        data: {
            permission: [BLOG_PERMISSIONS.edit, BLOG_PERMISSIONS.create, BLOG_PERMISSIONS.publish],
            title: 'Editar blog',
            breadcrumb: 'Editar blog',
        },
        loadComponent: blogEditor,
        title: 'Editar blog',
    },
    {
        path: ':slug',
        providers: provideBlogMarkdown(),
        loadComponent: blogReader,
        data: { title: 'Ver blog', breadcrumb: 'Ver blog' },
        title: 'Ver blog',
    },
];
