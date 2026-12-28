import { Component, DestroyRef, computed, forwardRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { AppSelectComponent } from '@shared/ui';
import type { SelectOption } from '@shared/ui';
import type { BlogVisibility } from '@/features/blogs/models/blog.models';

const valueAccessor = {
  provide: NG_VALUE_ACCESSOR,
  useExisting: forwardRef(() => BlogVisibilitySelectComponent),
  multi: true,
};

@Component({
  selector: 'app-blog-visibility-select',
  imports: [ReactiveFormsModule, AppSelectComponent],
  providers: [valueAccessor],
  template: `
    <app-select
      [formControl]="control"
      [label]="label()"
      [options]="options"
      [required]="true"
    />
    <p class="blog-visibility-select__description">{{ description() }}</p>
  `,
  styles: `
    .blog-visibility-select__description {
      color: var(--mat-sys-on-surface-variant);
      margin: 0.35rem 0 0;
    }
  `,
})
export class BlogVisibilitySelectComponent implements ControlValueAccessor {
  private readonly destroyRef = inject(DestroyRef);

  readonly label = input('Visibilidad');
  readonly control = new FormControl<BlogVisibility>('PRIVADO', { nonNullable: true });
  readonly value = signal<BlogVisibility>('PRIVADO');
  readonly options: SelectOption<BlogVisibility>[] = [
    { value: 'PRIVADO', label: 'Privado' },
    { value: 'INVITADOS', label: 'Invitados' },
    { value: 'PUBLICO', label: 'Público' },
  ];
  readonly description = computed(() => this.getDescription(this.value()));

  private onChange: (value: BlogVisibility) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    this.control.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      this.value.set(value);
      this.onChange(value);
      this.onTouched();
    });
  }

  writeValue(value: BlogVisibility | null): void {
    const visibility = value ?? 'PRIVADO';
    this.value.set(visibility);
    this.control.setValue(visibility, { emitEvent: false });
  }

  registerOnChange(fn: (value: BlogVisibility) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    if (isDisabled) this.control.disable({ emitEvent: false });
    else this.control.enable({ emitEvent: false });
  }

  private getDescription(value: BlogVisibility): string {
    switch (value) {
      case 'INVITADOS':
        return 'Solo las personas invitadas podrán leer este blog.';
      case 'PUBLICO':
        return 'Cualquier persona con el enlace podrá leer este blog.';
      default:
        return 'Solo tú podrás leer este blog.';
    }
  }
}
