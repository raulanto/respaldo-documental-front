import { Component, input, output } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AppButtonComponent, AppInputComponent } from '@shared/ui';

@Component({
  selector: 'app-blog-code-gate',
  // FormsModule aporta NgForm para que (ngSubmit) funcione sin recargar la página.
  imports: [FormsModule, ReactiveFormsModule, AppButtonComponent, AppInputComponent],
  templateUrl: './code-gate.html',
  styleUrl: './code-gate.scss',
})
export class BlogCodeGateComponent {
  readonly loading = input(false);
  readonly waitingSeconds = input(0);
  readonly errorMessage = input<string | null>(null);
  readonly codeSubmitted = output<string>();
  readonly code = new FormControl('', { nonNullable: true, validators: [Validators.required] });

  submit(): void {
    const code = this.code.value.trim();
    if (!code || this.loading() || this.waitingSeconds() > 0) {
      this.code.markAsTouched();
      return;
    }
    this.codeSubmitted.emit(code);
  }
}
