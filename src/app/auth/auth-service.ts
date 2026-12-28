import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

interface User {
  id: number;
  email: string;
  expiresAt: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly current = signal<User | null>(null);
  private timer?: number;
  readonly user = this.current.asReadonly();
  readonly error = signal('');

  private setUser(user: User | null) {
    if (!user && this.current()) void this.router.navigateByUrl('/rooms');
    clearTimeout(this.timer);
    this.current.set(user);
    this.error.set('');
    if (user) {
      this.timer = window.setTimeout(
        () => this.setUser(null),
        Math.max(0, user.expiresAt - Date.now()),
      );
    }
  }

  async restore() {
    try {
      const result = await firstValueFrom(
        this.http.get<{ user: User | null }>('/api/auth/session'),
      );
      this.setUser(result.user);
    } catch {
      this.error.set('Nepavyko patikrinti prisijungimo.');
    }
  }

  async submit(mode: 'login' | 'register', email: string, password: string) {
    const result = await firstValueFrom(
      this.http.post<{ user: User }>('/api/auth/' + mode, { email, password }),
    );
    this.setUser(result.user);
  }

  async logout() {
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', {}));
      this.setUser(null);
    } catch {
      this.error.set('Atsijungti nepavyko. Bandykite dar kartą.');
    }
  }
}
