import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { BlogCodeGateComponent } from './code-gate';

describe('BlogCodeGateComponent', () => {
  it('emits the trimmed code when submitted', () => {
    TestBed.configureTestingModule({ imports: [BlogCodeGateComponent] });
    const fixture = TestBed.createComponent(BlogCodeGateComponent);
    const submitted = vi.fn<(code: string) => void>();
    fixture.componentInstance.codeSubmitted.subscribe(submitted);
    fixture.componentInstance.code.setValue('  acceso-123  ');

    fixture.componentInstance.submit();

    expect(submitted).toHaveBeenCalledWith('acceso-123');
  });

  it('does not submit an empty code or while waiting', () => {
    TestBed.configureTestingModule({ imports: [BlogCodeGateComponent] });
    const fixture = TestBed.createComponent(BlogCodeGateComponent);
    const submitted = vi.fn<(code: string) => void>();
    fixture.componentInstance.codeSubmitted.subscribe(submitted);

    fixture.componentInstance.submit();
    fixture.componentRef.setInput('waitingSeconds', 5);
    fixture.componentInstance.code.setValue('acceso-123');
    fixture.componentInstance.submit();

    expect(submitted).not.toHaveBeenCalled();
  });
});
