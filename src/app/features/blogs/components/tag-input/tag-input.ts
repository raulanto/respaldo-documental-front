import { Component, DestroyRef, ElementRef, OnInit, computed, forwardRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { AppChipsComponent } from '@shared/ui';
import { finalize } from 'rxjs';
import type { BlogTag } from '@/features/blogs/models/blog.models';
import { TagsApi } from '@/features/blogs/services/tags.api';

let nextTagInputId = 0;

const valueAccessor = {
  provide: NG_VALUE_ACCESSOR,
  useExisting: forwardRef(() => BlogTagInputComponent),
  multi: true,
};

function uniqueNames(names: readonly string[]): string[] {
  return names.reduce<string[]>((result, name) => {
    const trimmed = name.trim();
    if (trimmed && !result.some((existing) => existing.toLocaleLowerCase() === trimmed.toLocaleLowerCase())) {
      result.push(trimmed);
    }
    return result;
  }, []);
}

@Component({
  selector: 'app-blog-tag-input',
  imports: [ReactiveFormsModule, AppChipsComponent],
  providers: [valueAccessor],
  templateUrl: './tag-input.html',
  styleUrl: './tag-input.scss',
})
export class BlogTagInputComponent implements ControlValueAccessor, OnInit {
  private readonly tagsApi = inject(TagsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tagInput = viewChild<ElementRef<HTMLInputElement>>('tagInput');

  readonly inputId = `blog-tag-input-${++nextTagInputId}`;
  readonly listboxId = `${this.inputId}-options`;
  readonly tagsControl = new FormControl<string[]>([], { nonNullable: true });
  readonly selectedTags = signal<string[]>([]);
  readonly catalog = signal<BlogTag[]>([]);
  readonly query = signal('');
  readonly activeIndex = signal(-1);
  readonly loading = signal(false);
  readonly creating = signal(false);
  readonly error = signal<string | null>(null);
  readonly disabled = signal(false);

  readonly suggestions = computed(() => {
    const query = this.query().trim().toLocaleLowerCase();
    if (!query) return [];
    return this.catalog().filter(
      (tag) =>
        tag.nombre.toLocaleLowerCase().includes(query) &&
      !this.selectedTags().some(
          (selected) => selected.toLocaleLowerCase() === tag.nombre.toLocaleLowerCase(),
        ),
    );
  });
  readonly activeSuggestionId = computed(() =>
    this.suggestions()[this.activeIndex()] ? this.optionId(this.activeIndex()) : null,
  );
  readonly hasExactSuggestion = computed(() =>
    this.catalog().some(
      (tag) => tag.nombre.toLocaleLowerCase() === this.query().trim().toLocaleLowerCase(),
    ),
  );

  private onChange: (value: string[]) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    this.tagsControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((tags) => {
        this.selectedTags.set(tags);
        this.onChange(tags);
        this.onTouched();
      });
  }

  ngOnInit(): void {
    this.loading.set(true);
    this.tagsApi
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (!response.success || !response.data) {
            this.error.set(response.message || 'No se pudieron cargar las etiquetas.');
            return;
          }
          this.catalog.set(response.data);
        },
        error: () => this.error.set('No se pudieron cargar las etiquetas existentes.'),
      });
  }

  writeValue(value: unknown): void {
    const names = Array.isArray(value)
      ? value.filter((name): name is string => typeof name === 'string')
      : [];
    const unique = uniqueNames(names);
    this.selectedTags.set(unique);
    this.tagsControl.setValue(unique, { emitEvent: false });
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
    if (isDisabled) {
      this.tagsControl.disable({ emitEvent: false });
    } else {
      this.tagsControl.enable({ emitEvent: false });
    }
  }

  optionId(index: number): string {
    return `${this.listboxId}-option-${index}`;
  }

  focusSearch(): void {
    if (!this.disabled()) this.tagInput()?.nativeElement.focus();
  }

  onQueryChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.query.set(input.value);
    this.activeIndex.set(-1);
    this.error.set(null);
  }

  onKeydown(event: KeyboardEvent): void {
    const suggestions = this.suggestions();

    if (event.key === 'ArrowDown' && suggestions.length > 0) {
      event.preventDefault();
      this.activeIndex.update((index) => (index + 1) % suggestions.length);
      return;
    }
    if (event.key === 'ArrowUp' && suggestions.length > 0) {
      event.preventDefault();
      this.activeIndex.update((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
      return;
    }
    if (event.key === 'Escape') {
      this.query.set('');
      this.activeIndex.set(-1);
      return;
    }
    if (event.key !== 'Enter') return;

    event.preventDefault();
    const activeSuggestion = suggestions[this.activeIndex()];
    if (activeSuggestion) {
      this.addTag(activeSuggestion.nombre);
      return;
    }

    const exactSuggestion = this.catalog().find(
      (tag) => tag.nombre.toLocaleLowerCase() === this.query().trim().toLocaleLowerCase(),
    );
    if (exactSuggestion) {
      this.addTag(exactSuggestion.nombre);
      return;
    }
    this.createTag();
  }

  onBlur(): void {
    this.onTouched();
    this.query.set('');
    this.activeIndex.set(-1);
  }

  selectSuggestion(tag: BlogTag): void {
    this.addTag(tag.nombre);
  }

  private addTag(name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (
      this.selectedTags().some(
        (tag) => tag.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
      )
    ) {
      this.error.set('Esta etiqueta ya fue agregada.');
      return;
    }

    this.tagsControl.setValue([...this.tagsControl.value, trimmed]);
    this.query.set('');
    this.activeIndex.set(-1);
    this.error.set(null);
  }

  private createTag(): void {
    const name = this.query().trim();
    if (!name || this.disabled() || this.creating()) return;

    if (
      this.selectedTags().some(
        (tag) => tag.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      this.error.set('Esta etiqueta ya fue agregada.');
      return;
    }

    this.creating.set(true);
    this.error.set(null);
    this.tagsApi
      .create({ nombre: name })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.creating.set(false)),
      )
      .subscribe({
        next: (response) => {
          const createdTag = response.data;
          if (!response.success || !createdTag) {
            this.error.set(response.message || 'No se pudo crear la etiqueta.');
            return;
          }

          this.catalog.update((tags) =>
            tags.some((tag) => tag.id === createdTag.id)
              ? tags
              : [...tags, createdTag],
          );
          this.addTag(createdTag.nombre);
        },
        error: () => this.error.set('No se pudo crear la etiqueta. Inténtalo nuevamente.'),
      });
  }
}
