import { describe, expect, it } from 'vitest';
import { normalizeBlogSummary } from '../../models/blog.models';
import {
    blogListDestinationSummary,
    blogListSectionHeading,
    isBlogSummaryList,
    routeBlogCategory,
} from './blog-list.utils';

describe('blog list utilities', () => {
    it('accepts only known route categories', () => {
        expect(routeBlogCategory('MANUALES')).toBe('MANUALES');
        expect(routeBlogCategory('DESCONOCIDA')).toBeNull();
    });

    it('uses plural section headings for document categories', () => {
        expect(blogListSectionHeading('MANUALES')).toBe('Manuales');
        expect(blogListSectionHeading(null)).toBe('Mis blogs');
    });

    it('formats multiple destinations and open access', () => {
        const blog = normalizeBlogSummary({
            id: 1,
            titulo: 'Manual',
            categoria: 'MANUALES',
            areasDestino: [{ id: 3, nombre: 'Operaciones' }],
            cargosDestino: [{ id: 12, areaId: 3, nombre: 'Analista' }],
        });

        expect(blogListDestinationSummary(blog)).toBe(
            'Área: Operaciones · Cargo: Analista',
        );
        expect(
            blogListDestinationSummary(normalizeBlogSummary({
                id: 2,
                titulo: 'Procedimiento',
                categoria: 'PROCEDIMIENTOS',
            })),
        ).toBe('Todos los usuarios activos al publicarse y validarse');
    });

    it('validates summary list shape', () => {
        expect(isBlogSummaryList([{ id: 1, titulo: 'Uno' }])).toBe(true);
        expect(isBlogSummaryList([{ id: 1 }])).toBe(false);
    });
});
