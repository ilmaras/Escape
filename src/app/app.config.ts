import { AuthService } from './auth/auth-service';
import {
  inject,
  provideAppInitializer,
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    // Bendras narsykles klaidu gaudymas
    provideBrowserGlobalErrorListeners(),

    // HTTP uzklausu palaikymas
    provideHttpClient(),

    // Prisijungimo sesijos atkurimas paleidziant programa
    provideAppInitializer(() => inject(AuthService).restore()),

    // Marsrutai ir ju parametru perdavimas komponentams
    provideRouter(routes, withComponentInputBinding()),
  ],
};
