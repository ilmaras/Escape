import { Component, computed, input } from '@angular/core';
import type { Room } from './room';

const illustrations: Record<string, string[]> = {
  'images/svyturys.jpg': [
    '#548ca3',
    '#17465c',
    'M10 83Q19 76 28 83T46 83T64 83T82 83 M34 78L41 40H59L66 78 M36 40H64 M40 39V24H60V39 M35 24L50 12L65 24Z M50 25V37 M11 22L32 29 M11 40L32 34 M89 22L68 29 M89 40L68 34 M39 54L62 62 M37 65L64 74',
  ],
  'images/gintaras.jpg': [
    '#db9945',
    '#914421',
    'M10 40L31 15H69L90 40L50 86Z M10 40H90 M31 15L34 40L50 86L66 40L69 15 M34 40L50 15L66 40 M50 40V86',
  ],
  'images/reisas.jpg': [
    '#548985',
    '#124745',
    'M50 12V75 M44 16A6 6 0 1 0 56 16A6 6 0 1 0 44 16 M34 33H66 M15 55Q17 74 50 85Q83 74 85 55 M10 66L15 53L28 60 M72 60L85 53L90 66 M50 75V85',
  ],
  'images/laikrodziai.jpg': [
    '#93719b',
    '#4a3659',
    'M50 13A37 37 0 1 0 50 87A37 37 0 1 0 50 13 M50 21V26 M50 74V79 M21 50H26 M74 50H79 M50 33V50L66 60 M30 30L33 33 M70 30L67 33 M30 70L33 67 M70 70L67 67',
  ],
};

@Component({
  selector: 'app-room-art',
  template: `
    <div class="art" aria-hidden="true" [style.--light]="art()[0]" [style.--deep]="art()[1]">
      <span>{{ number() }}</span>
      <svg
        viewBox="0 0 100 100"
        fill="none"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path [attr.d]="art()[2]" />
      </svg>
    </div>
  `,
})
export class RoomArt {
  readonly room = input.required<Room>();
  protected readonly number = computed(() => String(this.room().id).padStart(2, '0'));
  protected readonly art = computed(
    () => illustrations[this.room().image] ?? ['#548ca3', '#17465c', ''],
  );
}
