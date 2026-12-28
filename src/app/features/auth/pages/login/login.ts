import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AppInputComponent, AppButtonComponent, AppCardComponent } from '@shared/ui';
import { AuthStore } from '@/core/store/auth.store';
import { getErrorMessage } from '@core/utils/http-error.utils';

type LoginStep = 'email' | 'password';

/** Mensaje amigable por código HTTP; `getErrorMessage` prioriza el `message` real del backend si viene. */
function resolveLoginError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return getErrorMessage(error, 'No se pudo iniciar sesión. Inténtalo nuevamente.');
  }
  switch (error.status) {
    case 0:
      return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
    case 401:
      return getErrorMessage(error, 'Usuario o contraseña incorrectos.');
    case 403:
      return getErrorMessage(error, 'Tu cuenta no tiene acceso a esta aplicación.');
    case 429:
      return getErrorMessage(error, 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.');
    default:
      return getErrorMessage(error, 'No se pudo iniciar sesión. Inténtalo nuevamente.');
  }
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, MatIconModule, AppInputComponent, AppButtonComponent, AppCardComponent],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  public readonly step = signal<LoginStep>('email');
  public readonly loading = signal(false);
  public readonly errorMessage = signal('');
  public readonly justRegistered = signal(this.route.snapshot.queryParamMap.get('registered') === '1');

  public readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  get emailErrorMessage(): string | null {
    const control = this.loginForm.controls.email;
    if (!control.touched) return null;
    if (control.hasError('required')) return 'El correo es requerido';
    if (control.hasError('email')) return 'Ingresa un correo válido';
    return null;
  }

  get passwordErrorMessage(): string | null {
    const control = this.loginForm.controls.password;
    if (!control.touched) return null;
    if (control.hasError('required')) return 'La contraseña es requerida';
    if (control.hasError('minlength')) return 'Debe tener al menos 6 caracteres';
    return null;
  }

  continueWithEmail(): void {
    const emailControl = this.loginForm.controls.email;
    emailControl.markAsTouched();
    if (emailControl.invalid) return;

    this.errorMessage.set('');
    this.step.set('password');
  }

  goBackToEmail(): void {
    this.step.set('email');
    this.loginForm.controls.password.reset();
    this.errorMessage.set('');
  }

  async onSubmit() {
    if (this.step() === 'email') {
      this.continueWithEmail();
      return;
    }

    const passwordControl = this.loginForm.controls.password;
    passwordControl.markAsTouched();
    if (passwordControl.invalid) return;

    this.loading.set(true);
    this.errorMessage.set('');
    this.justRegistered.set(false);

    try {
      const returnUrl = this.route.snapshot.queryParams['returnUrl'];
      const { email, password } = this.loginForm.getRawValue();
      await this.authService.login({usernameOrEmail:email,password :password},returnUrl);
    } catch (error) {
      this.errorMessage.set(resolveLoginError(error));
      passwordControl.reset();
    } finally {
      this.loading.set(false);
    }
  }
}
