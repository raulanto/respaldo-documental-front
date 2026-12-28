import type { BlogApiResponse, BlogSummary } from '../../models/blog.models';

export type BlogListViewMode = 'tabla' | 'lista' | 'cuadricula';

export type BlogListRequestResult =
    | { kind: 'response'; response: BlogApiResponse<BlogSummary[]> }
    | { kind: 'error'; error: unknown };
