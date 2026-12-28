import { AuthForm } from './auth/auth-form';
import { Routes } from '@angular/router';
import { RoomList } from './room-list/room-list';
import { RoomDetails } from './room-details/room-details';

import { authGuard } from './auth/auth-guard';
import { ReservationList } from './reservation-list/reservation-list';
import { ReservationForm } from './reservation-form/reservation-form';

export const routes: Routes = [
  { path: 'reservations', component: ReservationList, canActivate: [authGuard] },
  {
    path: 'reservations/new/:roomId/:day/:sessionId',
    component: ReservationForm,
    canActivate: [authGuard],
  },
  { path: 'reservations/:id/edit', component: ReservationForm, canActivate: [authGuard] },
  { path: 'login', component: AuthForm },
  { path: 'register', component: AuthForm },
  { path: 'rooms', component: RoomList },
  { path: 'rooms/:id', component: RoomDetails },

  // Neatpazintus adresus nukreipti i kambariu sarasa
  { path: '**', redirectTo: 'rooms' },
];
