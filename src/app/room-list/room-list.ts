import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RoomService } from '../room-service';
import { RoomArt } from '../room-art';

@Component({
  imports: [RouterLink, RoomArt],
  templateUrl: './room-list.html',
})
export class RoomList {
  protected readonly list = inject(RoomService).list();
}
