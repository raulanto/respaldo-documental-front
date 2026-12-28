import type {
    BlogCategory,
    BlogSummary,
} from '../../models/blog.models';
import {
    blogCategoryLabel,
    blogDestinationSummary,
    isBlogCategory,
} from '../../models/blog.models';
import type { BlogListViewMode } from './blog-list.models';

export const BLOG_LIST_VIEW_MODES: BlogListViewMode[] = ['tabla', 'lista', 'cuadricula'];
export const BLOG_LIST_VIEW_MODE_STORAGE_PREFIX = 'blog-list-view:';

export const BLOG_LIST_SECTION_LABELS: Partial<Record<BlogCategory, string>> = {
    CIRCULARES: 'Circulares',
    MANUALES: 'Manuales',
    PROCEDIMIENTOS: 'Procedimientos',
    POLITICAS: 'Políticas',
    CODIGOS: 'Códigos',
    REGLAMENTOS: 'Reglamentos',
    LINEAMIENTOS: 'Lineamientos',
    GUIAS: 'Guías',
    PLANES: 'Planes',
    PROGRAMAS: 'Programas',
};

export function routeBlogCategory(value: unknown): BlogCategory | null {
    return typeof value === 'string' && isBlogCategory(value) ? value : null;
}

export function isBlogSummaryList(value: unknown): value is BlogSummary[] {
    return (
        Array.isArray(value) &&
        value.every(
            (blog: unknown) =>
                typeof blog === 'object' &&
                blog !== null &&
                'id' in blog &&
                'titulo' in blog,
        )
    );
}

export function blogListSectionHeading(category: BlogCategory | null): string {
    return category
        ? BLOG_LIST_SECTION_LABELS[category] ?? blogCategoryLabel(category)
        : 'Mis blogs';
}

export function blogListDestinationSummary(blog: BlogSummary): string {
    return blogDestinationSummary(blog, true);
}
