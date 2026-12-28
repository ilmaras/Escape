import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth-service';

// Neprisijungus issaugoti grizimo adresa ir nukreipti i prisijungima
export const authGuard: CanActivateFn = (_, state) => {
  const auth = inject(AuthService);
  return auth.user()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};
