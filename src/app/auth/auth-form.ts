import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from './auth-service';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './auth-form.html',
  styleUrl: './auth-form.css',
})
export class AuthForm {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly returnUrl = inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl');
  protected readonly register = inject(ActivatedRoute).snapshot.routeConfig?.path === 'register';
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: [
      '',
      [
        Validators.required,
        Validators.email,
        Validators.maxLength(254),
        Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
      ],
    ],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
    confirm: ['', this.register ? Validators.required : []],
  });
  protected readonly fields = this.form.controls;

  protected get matchesEmail() {
    const { email, password } = this.fields;
    return (
      this.register &&
      password.value.length > 0 &&
      password.value.trim().toLowerCase() === email.value.trim().toLowerCase()
    );
  }

  protected async submit() {
    if (this.pending()) return;
    this.form.markAllAsTouched();
    this.error.set('');
    const { email, password, confirm } = this.form.getRawValue();
    if (this.form.invalid || this.matchesEmail || (this.register && password !== confirm)) return;
    this.pending.set(true);
    try {
      await this.auth.submit(this.register ? 'register' : 'login', email, password);
      // Grizti i rezervacijos puslapi arba kambariu sarasa
      const destination =
        this.returnUrl && /^\/reservations(\/|$)/.test(this.returnUrl) ? this.returnUrl : '/rooms';
      await this.router.navigateByUrl(destination, { replaceUrl: true });
    } catch (error) {
      this.error.set(
        (error instanceof HttpErrorResponse && error.error?.error) ||
          'Nepavyko susisiekti su serveriu.',
      );
    } finally {
      this.pending.set(false);
    }
  }
}
