import { afterRenderEffect, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReservationService, reservationError } from '../reservation-service';

@Component({
  imports: [RouterLink],
  templateUrl: './reservation-list.html',
  styleUrl: './reservation-list.css',
})
export class ReservationList {
  private readonly service = inject(ReservationService);
  protected readonly list = this.service.list();
  protected readonly confirmId = signal<number | null>(null);
  protected readonly pending = signal(false);
  protected readonly error = signal('');
  protected readonly message = reservationError;
  private readonly keep = viewChild<ElementRef<HTMLButtonElement>>('keep');

  constructor() {
    // Fokusas ant „Ne“, kad Enter netycia neatsauktu rezervacijos
    afterRenderEffect(() => this.keep()?.nativeElement.focus());
  }

  protected async cancel(id: number) {
    if (this.pending() || this.confirmId() !== id) return;
    this.pending.set(true);
    this.error.set('');
    try {
      await this.service.remove(id);
      this.confirmId.set(null);
      this.list.reload();
    } catch (error) {
      this.error.set(reservationError(error));
    } finally {
      this.pending.set(false);
    }
  }
}
