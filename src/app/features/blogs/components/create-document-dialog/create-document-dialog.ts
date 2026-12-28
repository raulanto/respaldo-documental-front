import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { AppButtonComponent, AppInputComponent } from '@shared/ui';

export interface CreateDocumentDialogData {
  heading: string;
}

/** Primer paso del flujo de creación: pide el título antes de entrar al editor. */
@Component({
  selector: 'app-create-document-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatIconModule, AppButtonComponent, AppInputComponent],
  template: `
    <header class="create-document-dialog__header">
      <h2 mat-dialog-title id="create-document-title">{{ data.heading }}</h2>
      <button appButton type="button" variant="text" color="secondary" aria-label="Cerrar diálogo" mat-dialog-close>
        <mat-icon>close</mat-icon>
      </button>
    </header>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content aria-labelledby="create-document-title" class="create-document-dialog__content">
        <app-input label="Título del documento" formControlName="titulo" [required]="true" [maxLength]="250" />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button appButton type="button" variant="text" color="secondary" mat-dialog-close>Cancelar</button>
        <button appButton type="submit" variant="filled" color="primary">Continuar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    :host { display: block; width: min(28rem, calc(100vw - 2rem)); }
    .create-document-dialog__header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem 1.5rem 0; }
    .create-document-dialog__header h2 { margin: 0; }
    .create-document-dialog__content { display: grid; gap: 1rem; }
  `,
})
export class CreateDocumentDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<CreateDocumentDialogComponent, string>);
  private readonly fb = inject(FormBuilder);
  readonly data = inject<CreateDocumentDialogData>(MAT_DIALOG_DATA);

  readonly form = this.fb.nonNullable.group({
    titulo: ['', [Validators.required, Validators.maxLength(250), Validators.pattern(/\S/)]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.dialogRef.close(this.form.controls.titulo.value.trim());
  }
}
