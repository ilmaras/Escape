import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { RoomList } from './room-list/room-list';
import { RoomDetails } from './room-details/room-details';

describe('Kambariai', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.removeItem('escape.theme');
    document.body.classList.remove('dark');
  });

  it('Pradinė tema tamsi, pasirinkta šviesi tema išlieka', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(document.body.classList.contains('dark')).toBe(true);
    fixture.nativeElement.querySelector('button').click();
    fixture.destroy();
    TestBed.createComponent(App);
    expect(document.body.classList.contains('dark')).toBe(false);
  });

  it('Rodo sąrašo klaidą ir leidžia kartoti užklausą', async () => {
    const fixture = TestBed.createComponent(RoomList);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Nepavyko');
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    http.expectOne('/api/rooms').flush({ rooms: [] });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Kambarių nėra');
  });

  it('Filtruoja pagal datą, užimto seanso pasirinkti negalima', async () => {
    const fixture = TestBed.createComponent(RoomDetails);
    const http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    http.expectOne('/api/rooms/1').flush({ room: { id: 1, name: 'Kambarys', image: '' } });
    await vi.waitFor(() => expect(fixture.nativeElement.querySelector('input')).toBeTruthy());
    const day = fixture.nativeElement.querySelector('input');
    http.expectOne('/api/rooms/1/sessions?date=' + day.value).flush({
      sessions: [
        { id: 1, startTime: day.value + 'T12:00', booked: true },
        { id: 2, startTime: day.value + 'T15:00', booked: false },
      ],
    });
    await fixture.whenStable();
    const [busy, free] = fixture.nativeElement.querySelectorAll('button');
    expect(busy.disabled).toBe(true);
    free.click();
    fixture.detectChanges();
    expect(free.textContent).toContain('Pasirinkta');
    day.value = '2035-02-01';
    day.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    http.expectOne('/api/rooms/1/sessions?date=2035-02-01').flush({ sessions: [] });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('seansų nėra');
  });
});
