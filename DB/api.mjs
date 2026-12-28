import { createAuth } from './auth.mjs';
import { createReservations } from './reservations.mjs';
import { createServer } from 'node:http';
import { openDatabase } from './sqlite.mjs';

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function createApi(db) {
  const auth = createAuth(db);
  const reservations = createReservations(db, auth);
  const rooms = `
    SELECT id, name, description, image, difficulty, duration,
           min_players AS minPlayers, max_players AS maxPlayers, price
    FROM rooms`;
  const listRooms = db.prepare(rooms + ' ORDER BY id');
  const findRoom = db.prepare(rooms + ' WHERE id = ?');
  // LEFT JOIN itraukia ir laisvus seansus, kuriems nera rezervacijos
  const listSessions = db.prepare(`
    SELECT s.id, s.room_id AS roomId, s.start_time AS startTime,
           r.id IS NOT NULL AS booked, r.user_id = ? AS mine,
           datetime(s.start_time) <= datetime('now', 'localtime') AS started
    FROM sessions s LEFT JOIN reservations r ON r.session_id = s.id
    WHERE s.room_id = ? AND s.start_time >= ? AND s.start_time < ?
    ORDER BY s.start_time
  `);

  return createServer(async (request, response) => {
    // API naudojami HTTP atsakymu kodai
    // 200 - uzklausa ivykdyta
    // 201 - sukurta paskyra arba rezervacija
    // 204 - rezervacija pasalinta, atsakymas be turinio
    // 400 - netinkami uzklausos duomenys
    // 401 - nera galiojancios sesijos arba klaidingi prisijungimo duomenys
    // 404 - adresas, kambarys arba naudotojo rezervacija nerasta
    // 405 - siuo adresu HTTP metodas neleidziamas
    // 409 - seansas uzimtas ar prasidejes arba el. pastas jau registruotas
    // 500 - vidine serverio klaida
    function send(status, body) {
      response.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      response.end(JSON.stringify(body));
    }

    try {
      const { pathname, searchParams } = new URL(request.url, 'http://localhost');
      if (pathname.startsWith('/api/auth/')) {
        return await auth.handle(request, response, pathname.slice('/api/auth/'.length), send);
      }
      const reservationPath = pathname.match(/^\/api\/reservations(?:\/([^/]+))?$/);
      if (reservationPath) return await reservations(request, response, reservationPath[1], send);
      const match = pathname.match(/^\/api\/rooms\/([^/]+)(\/sessions)?$/);
      if (!match && pathname !== '/api/rooms') return send(404, { error: 'Adresas nerastas.' });
      if (request.method !== 'GET') {
        response.setHeader('Allow', 'GET');
        return send(405, { error: 'Leidžiamos tik GET užklausos.' });
      }
      if (!match) return send(200, { rooms: listRooms.all() });

      const id = Number(match[1]);
      if (!/^[1-9]\d*$/.test(match[1]) || !Number.isSafeInteger(id)) {
        return send(400, { error: 'Netinkamas kambario ID.' });
      }
      const room = findRoom.get(id);
      if (!room) return send(404, { error: 'Kambarys nerastas.' });
      if (!match[2]) return send(200, { room });

      const date = searchParams.get('date');
      if (!validDate(date)) return send(400, { error: 'Nurodykite datą formatu YYYY-MM-DD.' });
      const user = auth.session(request);
      const sessions = listSessions.all(user?.id ?? null, id, date + 'T00:00', date + 'T24:00');
      send(200, {
        sessions: sessions.map((s) => ({
          ...s,
          booked: Boolean(s.booked),
          mine: Boolean(s.mine),
          started: Boolean(s.started),
        })),
      });
    } catch (error) {
      console.error(error);
      send(500, { error: 'Nepavyko gauti duomenų.' });
    }
  });
}

if (import.meta.main) {
  const db = openDatabase();
  const server = createApi(db);
  server.on('close', () => db.close());
  server.listen(3000, '127.0.0.1', () => console.log('API http://127.0.0.1:3000/api/rooms'));
}
