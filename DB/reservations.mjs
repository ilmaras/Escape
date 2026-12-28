import { readJson } from './read-json.mjs';
const SQLITE_CONSTRAINT_UNIQUE = 2067;

export function createReservations(db, auth) {
  // Naudotojo rezervacijas susiejame su seanso laiku ir kambario pavadinimu
  const query = `
    SELECT r.id, r.session_id AS sessionId, r.players, s.room_id AS roomId,
           s.start_time AS startTime, rooms.name AS roomName
    FROM reservations r
    JOIN sessions s ON s.id = r.session_id
    JOIN rooms ON rooms.id = s.room_id
    WHERE r.user_id = ?`;
  const list = db.prepare(query + ' ORDER BY s.start_time, r.id');
  const find = db.prepare(query + ' AND r.id = ?');
  const limits = db.prepare(`
    SELECT min_players, max_players,
           datetime(start_time) <= datetime('now', 'localtime') AS started
    FROM rooms
    JOIN sessions ON sessions.room_id = rooms.id WHERE sessions.id = ?
  `);
  const add = db.prepare(
    'INSERT INTO reservations (session_id, players, user_id) VALUES (?, ?, ?)',
  );
  const change = db.prepare(
    'UPDATE reservations SET session_id = ?, players = ? WHERE user_id = ? AND id = ?',
  );
  const remove = db.prepare('DELETE FROM reservations WHERE user_id = ? AND id = ?');

  return async function handle(request, response, rawId, send) {
    const { method } = request;
    const methods = rawId ? ['GET', 'PUT', 'DELETE'] : ['GET', 'POST'];
    if (!methods.includes(method)) {
      response.setHeader('Allow', methods.join(', '));
      return send(405, { error: 'Netinkamas užklausos metodas.' });
    }
    const input = method === 'POST' || method === 'PUT' ? await readJson(request) : null;
    // Rezervacijos savininka nustatome pagal prisijungimo sesija
    const user = auth.session(request);
    if (!user) return send(401, { error: 'Prisijunkite prie paskyros.' });

    const id = Number(rawId);
    if (rawId) {
      if (!/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(id)) {
        return send(400, { error: 'Netinkamas rezervacijos ID.' });
      }
      const reservation = find.get(user.id, id);
      if (!reservation) return send(404, { error: 'Rezervacija nerasta.' });
      if (method === 'GET') return send(200, { reservation });
      if (method === 'DELETE') {
        remove.run(user.id, id);
        return send(204);
      }
    } else if (method === 'GET') {
      return send(200, { reservations: list.all(user.id) });
    }

    const { sessionId, players } = input ?? {};
    if (
      !Number.isSafeInteger(sessionId) ||
      sessionId < 1 ||
      !Number.isSafeInteger(players) ||
      Object.keys(input).length !== 2
    ) {
      return send(400, { error: 'Nurodykite seansą ir sveiką dalyvių skaičių.' });
    }
    const room = limits.get(sessionId);
    if (!room) return send(400, { error: 'Pasirinkto seanso nėra.' });
    if (room.started)
      return send(409, { error: 'Šis seansas jau prasidėjo. Pasirinkite kitą laiką.' });
    if (players < room.min_players || players > room.max_players) {
      return send(400, {
        error: `Dalyvių skaičius turi būti nuo ${room.min_players} iki ${room.max_players}.`,
      });
    }

    try {
      if (method === 'POST') {
        const result = add.run(sessionId, players, user.id);
        return send(201, { reservation: find.get(user.id, result.lastInsertRowid) });
      }
      change.run(sessionId, players, user.id, id);
      return send(200, { reservation: find.get(user.id, id) });
    } catch (error) {
      // Unikalus session_id neleidzia dukart rezervuoti to paties seanso
      if (error.errcode === SQLITE_CONSTRAINT_UNIQUE)
        return send(409, { error: 'Šis seansas jau užimtas.' });
      throw error;
    }
  };
}
