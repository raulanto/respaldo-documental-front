import { describe, expect, it } from 'vitest';
import {
    normalizeBlog,
    normalizeBlogSummary,
    blogFromVersion,
    normalizeBlogVersion,
    normalizePendingBlogVersion,
    isBlogAuthor,
} from './blog.models';

describe('blog document normalization', () => {
    it('keeps plural destinations and legacy first-destination fields', () => {
        const document = normalizeBlogSummary({
            id: 8,
            titulo: 'Manual de operación',
            categoria: 'MANUALES',
            estadoAprobacion: 'PENDIENTE',
            areaDestinoId: 3,
            areaDestino: 'Operaciones',
            cargoDestinoId: 12,
            cargoDestino: 'Analista',
            areasDestino: [
                { id: 3, nombre: 'Operaciones' },
                { id: 4, nombre: 'Finanzas' },
            ],
            cargosDestino: [
                { id: 12, areaId: 3, nombre: 'Analista' },
                { id: 13, areaId: 4, nombre: 'Coordinación' },
            ],
        });

        expect(document).toMatchObject({
            categoria: 'MANUALES',
            estadoAprobacion: 'PENDIENTE',
            areaDestinoId: 3,
            areaDestino: 'Operaciones',
            cargoDestinoId: 12,
            cargoDestino: 'Analista',
            areasDestino: [
                { id: 3, nombre: 'Operaciones' },
                { id: 4, nombre: 'Finanzas' },
            ],
            cargosDestino: [
                { id: 12, areaId: 3, nombre: 'Analista' },
                { id: 13, areaId: 4, nombre: 'Coordinación' },
            ],
        });
    });

    it('normalizes legacy single destinations as one-item destination lists', () => {
        const document = normalizeBlogSummary({
            id: 9,
            areaDestinoId: 3,
            areaDestino: 'Operaciones',
            cargoDestinoId: 12,
            cargoDestino: 'Analista',
        });

        expect(document.areasDestino).toEqual([{ id: 3, nombre: 'Operaciones' }]);
        expect(document.cargosDestino).toEqual([{ id: 12, areaId: null, nombre: 'Analista' }]);
    });

    it('keeps the validation audit trail returned for a document', () => {
        const document = normalizeBlog({
            blog: { id: 8, categoria: 'CIRCULARES' },
            contenidoMd: '# Circular',
            validaciones: [{ usuarioId: 5, validadoEn: '2025-01-15T12:00:00Z' }],
        });

        expect(document.validaciones).toEqual([{ usuarioId: 5, validadoEn: '2025-01-15T12:00:00Z' }]);
    });

    it('defaults legacy content without a category to a blog', () => {
        expect(normalizeBlogSummary({ id: 2 }).categoria).toBe('BLOG');
    });

    it('normalizes a version review group and keeps unvalidated reviewers pending', () => {
        expect(
            normalizeBlogVersion({
                id: 41,
                numero: 3,
                estado: 'PENDIENTE',
                grupoId: 7,
                grupoNombre: 'Comité documental',
                apartadosAfectados: ['Alcance'],
                revisores: [
                    { usuarioId: 12, validadoEn: '2026-11-14T10:00:00Z' },
                    { usuarioId: 18, validadoEn: null },
                ],
            }),
        ).toMatchObject({
            id: 41,
            numero: 3,
            grupoId: 7,
            grupoNombre: 'Comité documental',
            apartadosAfectados: ['Alcance'],
            revisores: [
                { usuarioId: 12, validadoEn: '2026-11-14T10:00:00Z' },
                { usuarioId: 18, validadoEn: null },
            ],
        });
    });

    it('keeps the cover and tags submitted with a version', () => {
        expect(
            normalizeBlogVersion({
                id: 41,
                portadaUrl: 'https://cdn.example.com/portada.png',
                etiquetas: ['Calidad', { id: 2, nombre: 'Auditoría' }],
            }),
        ).toMatchObject({
            portadaUrl: 'https://cdn.example.com/portada.png',
            etiquetas: ['Calidad', 'Auditoría'],
        });
    });

    it('treats a version without a cover as having none', () => {
        expect(normalizeBlogVersion({ id: 41, portadaUrl: '' })).toMatchObject({
            portadaUrl: null,
            etiquetas: [],
        });
    });

    it('shows a version with the document template and the version content', () => {
        const blog = normalizeBlog({
            id: 8,
            titulo: 'Publicado',
            contenidoMd: 'Texto publicado',
            portadaUrl: 'https://cdn.example.com/anterior.png',
            etiquetas: ['Anterior'],
            plantillaId: 'plantilla-1',
        });
        const version = normalizeBlogVersion({ id: 41, titulo: 'Pendiente', contenidoMd: 'Texto nuevo' });

        expect(blogFromVersion(blog, version)).toMatchObject({
            id: 8,
            plantillaId: 'plantilla-1',
            titulo: 'Pendiente',
            contenidoMd: 'Texto nuevo',
            portadaUrl: null,
            etiquetas: [],
        });
    });

    it('requires the document ID when normalizing a pending version', () => {
        expect(normalizePendingBlogVersion({ blogId: 8, id: 41, numero: 3 })).toMatchObject({
            blogId: 8,
            id: 41,
            numero: 3,
        });
        expect(() => normalizePendingBlogVersion({ id: 41 })).toThrow(/blogId válido/);
    });
});

describe('isBlogAuthor', () => {
  it('compara el id del autor con el usuario', () => {
    expect(isBlogAuthor({ autor: { id: 7 } }, 7)).toBe(true);
    expect(isBlogAuthor({ autor: { id: 7 } }, 8)).toBe(false);
  });

  it('nunca es autor sin autor o sin sesión', () => {
    expect(isBlogAuthor({ autor: null }, undefined)).toBe(false);
    expect(isBlogAuthor({}, undefined)).toBe(false);
    expect(isBlogAuthor(null, 7)).toBe(false);
    expect(isBlogAuthor({ autor: { id: 7 } }, null)).toBe(false);
  });
});
