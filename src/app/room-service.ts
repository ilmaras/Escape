import { Injectable, Signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import type { Room, Session } from './room';

@Injectable({ providedIn: 'root' })
export class RoomService {
  list() {
    return httpResource<{ rooms: Room[] }>(() => '/api/rooms');
  }

  get(id: Signal<string>) {
    return httpResource<{ room: Room }>(() =>
      id() ? `/api/rooms/${encodeURIComponent(id())}` : undefined,
    );
  }

  sessions(room: Signal<Room | undefined>, date: Signal<string>) {
    // Pakeitus kambari arba data, httpResource uzklausia naujo tvarkarascio
    const schedule = httpResource<{ sessions: Session[] }>(() => {
      const current = room();
      if (!current || !date()) return undefined;
      return { url: `/api/rooms/${current.id}/sessions`, params: { date: date() } };
    });
    // Polling kas sekunde, kol veikia tvarkarasti rodantis komponentas
    interval(1000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        // Atnaujinti tik gavus duomenis ir nesant vykdomos uzklausos
        if (schedule.hasValue() && !schedule.isLoading()) schedule.reload();
      });
    return schedule;
  }
}
