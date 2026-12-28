import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import type { BlogApiResponse, BlogTag } from '../../models/blog.models';
import { TagsApi } from '../../services/tags.api';
import { BlogTagInputComponent } from './tag-input';

describe('BlogTagInputComponent', () => {
  it('creates a new tag once and prevents duplicates', () => {
    const createdTag: BlogTag = { id: 7, nombre: 'Angular' };
    const create = vi.fn(() =>
      of({
        success: true,
        message: null,
        data: createdTag,
        errors: null,
        pagination: null,
      } satisfies BlogApiResponse<BlogTag>),
    );
    TestBed.configureTestingModule({
      imports: [BlogTagInputComponent],
      providers: [
        {
          provide: TagsApi,
          useValue: {
            list: () =>
              of({
                success: true,
                message: null,
                data: [],
                errors: null,
                pagination: null,
              } satisfies BlogApiResponse<BlogTag[]>),
            create,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(BlogTagInputComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.query.set('Angular');
    component.onKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
    component.query.set('Angular');
    component.onKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(create).toHaveBeenCalledTimes(1);
    expect(component.selectedTags()).toEqual(['Angular']);
  });
});
