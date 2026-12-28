import { AuthService } from './auth/auth-service';
import { Component, DOCUMENT, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly auth = inject(AuthService);
  private readonly body = inject(DOCUMENT).body;
  protected readonly dark = signal(true);

  constructor() {
    try {
      this.dark.set(localStorage.getItem('escape.theme') !== 'light');
    } catch {}
    this.body.classList.toggle('dark', this.dark());
  }

  protected setTheme(dark: boolean) {
    this.dark.set(dark);
    this.body.classList.toggle('dark', dark);
    try {
      localStorage.setItem('escape.theme', dark ? 'dark' : 'light');
    } catch {}
  }
}
