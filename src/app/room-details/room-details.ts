import { formatDate } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RoomArt } from '../room-art';
import { RoomService } from '../room-service';

@Component({
  imports: [RoomArt, RouterLink],
  templateUrl: './room-details.html',
  styleUrl: './room-details.css',
})
export class RoomDetails {
  readonly id = input.required<string>();
  private readonly service = inject(RoomService);
  protected readonly details = this.service.get(this.id);
  protected readonly room = computed(() =>
    this.details.hasValue() ? this.details.value().room : undefined,
  );
  protected readonly date = signal(formatDate(new Date(), 'yyyy-MM-dd', 'en-US'));
  protected readonly schedule = this.service.sessions(this.room, this.date);
  protected readonly selected = linkedSignal({
    source: () => (this.schedule.hasValue() ? this.schedule.value().sessions : []),
    computation: (sessions, previous): number | null => {
      const id = previous?.value;
      return id && sessions.some((s) => s.id === id && !s.started && !s.booked) ? id : null;
    },
  });
}
