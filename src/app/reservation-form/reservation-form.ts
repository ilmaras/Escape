import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ReservationService, reservationError } from '../reservation-service';
import { RoomService } from '../room-service';

@Component({
  imports: [RouterLink, FormsModule],
  templateUrl: './reservation-form.html',
  styleUrl: './reservation-form.css',
})
export class ReservationForm {
  readonly id = input<string>();
  readonly roomId = input<string>();
  readonly day = input<string>();
  readonly sessionId = input<string>();
  private readonly service = inject(ReservationService);
  private readonly rooms = inject(RoomService);
  private readonly router = inject(Router);
  // Esamos rezervacijos duomenys redagavimo atveju
  protected readonly original = this.service.get(this.id);
  private readonly item = computed(() =>
    this.original.hasValue() ? this.original.value().reservation : undefined,
  );
  protected readonly details = this.rooms.get(
    computed(() => (this.id() ? String(this.item()?.roomId ?? '') : (this.roomId() ?? ''))),
  );
  protected readonly room = computed(() =>
    this.details.hasValue() ? this.details.value().room : undefined,
  );
  // Pradines formos reiksmes kuriant arba redaguojant rezervacija
  protected readonly date = linkedSignal(
    () => this.item()?.startTime.slice(0, 10) ?? this.day() ?? '',
  );
  protected readonly schedule = this.rooms.sessions(this.room, this.date);
  protected readonly players = linkedSignal<number | null>(
    () => this.item()?.players ?? this.room()?.minPlayers ?? null,
  );
  protected readonly selected = linkedSignal(() => {
    const item = this.item();
    const day = item?.startTime.slice(0, 10) ?? this.day();
    return day === this.date() ? (item?.sessionId ?? Number(this.sessionId())) : 0;
  });
  // Laisvi seansai ir redaguojamos rezervacijos seansas
  protected readonly available = computed(() => {
    if (!this.schedule.hasValue()) return [];
    return this.schedule
      .value()
      .sessions.filter((s) => !s.started && (!s.booked || s.id === this.item()?.sessionId));
  });
  // Seanso ir dalyviu skaiciaus patikra
  protected readonly validSession = computed(() =>
    this.available().some((s) => s.id === this.selected()),
  );
  protected readonly validPlayers = computed(() => {
    const room = this.room();
    const n = this.players();
    return (
      room && n !== null && Number.isInteger(n) && n >= room.minPlayers && n <= room.maxPlayers
    );
  });
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly message = reservationError;

  protected async save() {
    const n = this.players();
    if (this.pending() || !this.validSession() || !this.validPlayers() || n === null) return;
    this.pending.set(true);
    this.error.set('');
    try {
      await this.service.save(this.id(), this.selected(), n);
      await this.router.navigateByUrl('/reservations', { replaceUrl: true });
    } catch (error) {
      this.error.set(reservationError(error));
      // Seansas galejo prasideti arba ji rezervavo kita grupe
      if (error instanceof HttpErrorResponse && error.status === 409) this.schedule.reload();
    } finally {
      this.pending.set(false);
    }
  }
}
