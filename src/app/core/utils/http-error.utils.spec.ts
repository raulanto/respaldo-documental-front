import { describe, expect, it } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { getErrorMessage } from './http-error.utils';

describe('getErrorMessage', () => {
  it('prioriza el message del ApiResponse', () => {
    const error = new HttpErrorResponse({ status: 400, error: { message: 'Título requerido', errors: ['x'] } });
    expect(getErrorMessage(error, 'fallback')).toBe('Título requerido');
  });

  it('une los errors cuando no hay message', () => {
    const error = new HttpErrorResponse({ status: 400, error: { errors: ['Uno.', 'Dos.'] } });
    expect(getErrorMessage(error, 'fallback')).toBe('Uno. Dos.');
  });

  it('usa Error.message para errores lanzados por los servicios', () => {
    expect(getErrorMessage(new Error('Falló el backend'), 'fallback')).toBe('Falló el backend');
  });

  it('cae al fallback sin cuerpo útil', () => {
    expect(getErrorMessage(new HttpErrorResponse({ status: 500, error: null }), 'fallback')).toBe('fallback');
    expect(getErrorMessage(new HttpErrorResponse({ status: 400, error: { errors: [] } }), 'fallback')).toBe('fallback');
    expect(getErrorMessage('boom', 'fallback')).toBe('fallback');
  });
});
