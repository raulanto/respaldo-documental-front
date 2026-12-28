import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { AuthStore } from '@core/store/auth.store';
import type {
    BlogApiResponse,
    BlogCategory,
    BlogListQuery,
    BlogSummary,
} from '../models/blog.models';
import { BLOG_PERMISSIONS } from '../models/blog-permissions';
import { BlogsApi } from './blogs.api';

const CATEGORY_LIST_PERMISSIONS: Partial<Record<BlogCategory, string>> = {
    CIRCULARES: BLOG_PERMISSIONS.viewCirculares,
    MANUALES: BLOG_PERMISSIONS.viewManuales,
    PROCEDIMIENTOS: BLOG_PERMISSIONS.viewProcedimientos,
    POLITICAS: BLOG_PERMISSIONS.viewPoliticas,
    CODIGOS: BLOG_PERMISSIONS.viewCodigos,
    REGLAMENTOS: BLOG_PERMISSIONS.viewReglamentos,
    LINEAMIENTOS: BLOG_PERMISSIONS.viewLineamientos,
    GUIAS: BLOG_PERMISSIONS.viewGuias,
    PLANES: BLOG_PERMISSIONS.viewPlanes,
    PROGRAMAS: BLOG_PERMISSIONS.viewProgramas,
};

@Injectable({ providedIn: 'root' })
export class BlogListDataService {
    private readonly blogsApi = inject(BlogsApi);
    private readonly auth = inject(AuthStore);

    selectListRequest(
        category: BlogCategory | null,
        query: BlogListQuery,
    ): Observable<BlogApiResponse<BlogSummary[]>> {
        if (category) {
            const viewPermission = CATEGORY_LIST_PERMISSIONS[category];
            const hasScopedListAccess =
                this.auth.hasPermission(BLOG_PERMISSIONS.viewAll) ||
                (viewPermission !== undefined && this.auth.hasPermission(viewPermission));
            return hasScopedListAccess
                ? this.blogsApi.list(query)
                : this.blogsApi.listAvailable(query);
        }
        return this.auth.hasPermission(BLOG_PERMISSIONS.create) ||
            this.auth.hasPermission(BLOG_PERMISSIONS.viewAll)
            ? this.blogsApi.listMine(query)
            : this.blogsApi.listAvailable(query);
    }

    getVisitCount(blogId: number): Observable<number | null> {
        return this.blogsApi.getVisits(blogId).pipe(
            map((response) =>
                response.success && response.data ? response.data.totalVistas : null,
            ),
        );
    }
}
