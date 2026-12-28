import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import { inject, Injectable, Signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface Reservation {
  id: number;
  sessionId: number;
  players: number;
  roomId: number;
  roomName: string;
  startTime: string;
}

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly http = inject(HttpClient);
  private readonly url = '/api/reservations';

  list() {
    return httpResource<{ reservations: Reservation[] }>(() => this.url);
  }

  get(id: Signal<string | undefined>) {
    return httpResource<{ reservation: Reservation }>(() => {
      const key = id();
      return key ? this.url + '/' + encodeURIComponent(key) : undefined;
    });
  }

  // Esama rezervacija keiciama per PUT, nauja kuriama per POST
  save(id: string | undefined, sessionId: number, players: number) {
    const data = { sessionId, players };
    return firstValueFrom(
      id
        ? this.http.put(this.url + '/' + encodeURIComponent(id), data)
        : this.http.post(this.url, data),
    );
  }

  remove(id: number) {
    return firstValueFrom(this.http.delete(this.url + '/' + id));
  }
}

export function reservationError(error: unknown) {
  return error instanceof HttpErrorResponse && typeof error.error?.error === 'string'
    ? error.error.error
    : 'Nepavyko susisiekti su serveriu. Bandykite dar kartą.';
}
