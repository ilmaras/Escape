import assert from 'node:assert/strict';
import { once } from 'node:events';
import { beforeEach, afterEach, test } from 'node:test';
import { createApi } from './api.mjs';
import { openDatabase } from './sqlite.mjs';

let db, server, url;

// Kiekvienam API testui sukuriama atskira SQLite baze atmintyje
beforeEach(async () => {
  db = openDatabase(':memory:');
  server = createApi(db);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = `http://127.0.0.1:${server.address().port}/api/rooms`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function get(path) {
  const response = await fetch(url + path);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  return response.json();
}

test('Kambario duomenys sutampa su sąrašu', async () => {
  const { rooms } = await get('');
  assert.equal(rooms.length, 4);
  const { room } = await get('/' + rooms[0].id);
  assert.deepEqual(room, rooms[0]);
  assert.ok(room.minPlayers <= room.maxPlayers);
});

test('Pasirinkto kambario dienos seansai rodo užimtumą be paskyros duomenų', async () => {
  const day = db.prepare('SELECT date(min(start_time)) AS day FROM sessions').get().day;
  const path = '/1/sessions?date=' + day;
  const { sessions } = await get(path);
  assert.equal(sessions.length, 4);
  assert.ok(sessions.every((s) => s.roomId === 1 && s.startTime.startsWith(day) && !s.booked));
  const times = sessions.map((s) => s.startTime);
  assert.deepEqual(times, times.toSorted());
  db.exec("INSERT INTO users VALUES (1, 'a@example.test', 'hash', 'salt')");
  db.prepare('INSERT INTO reservations (session_id,user_id,players) VALUES (?,1,3)').run(
    sessions[0].id,
  );
  const updated = await get(path);
  assert.deepEqual(updated.sessions[0], { ...sessions[0], booked: true });
  assert.deepEqual(Object.keys(updated.sessions[0]).sort(), [
    'booked',
    'id',
    'mine',
    'roomId',
    'startTime',
    'started',
  ]);
  db.exec('DELETE FROM reservations');
  assert.deepEqual((await get(path)).sessions, sessions);
});

test('Diena be seansų grąžina tuščią sąrašą', async () => {
  assert.deepEqual(await get('/1/sessions?date=2000-02-29'), { sessions: [] });
});

test('Atmetami klaidingi parametrai, nežinomi adresai ir rašymo užklausos', async () => {
  for (const path of [
    '/abc',
    '/1/sessions',
    '/1/sessions?date=2026-02-29',
    '/1/sessions?date=2026-13-01',
  ]) {
    assert.equal((await fetch(url + path)).status, 400);
  }
  assert.equal((await fetch(url + '/999')).status, 404);
  assert.equal((await fetch(url + '/1/other')).status, 404);
  assert.equal((await fetch(url, { method: 'POST' })).status, 405);
});

function auth(path, body, cookie = '') {
  return fetch(new URL('/api/auth/' + path, url), {
    method: body ? 'POST' : 'GET',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const account = { email: 'a@example.test', password: 'testing-123' };

test('Registracija, sesijos atkūrimas, atsijungimas ir pakartotinis prisijungimas', async () => {
  const response = await auth('register', account);
  assert.equal(response.status, 201);
  const header = response.headers.get('set-cookie');
  assert.match(header, /HttpOnly; SameSite=Strict/);
  const cookie = header.split(';')[0];
  const { user } = await response.json();
  assert.deepEqual(Object.keys(user).sort(), ['email', 'expiresAt', 'id']);
  assert.equal(user.email, account.email);
  assert.notEqual(
    db.prepare('SELECT password_hash FROM users').get().password_hash,
    account.password,
  );
  assert.notEqual(
    db.prepare('SELECT token_hash FROM auth_sessions').get().token_hash,
    cookie.split('=')[1],
  );
  assert.equal((await (await auth('session')).json()).user, null);
  assert.deepEqual((await (await auth('session', undefined, cookie)).json()).user, user);
  assert.equal((await auth('logout', {}, cookie)).status, 200);
  assert.equal((await (await auth('session', undefined, cookie)).json()).user, null);
  assert.equal((await auth('login', account)).status, 200);
});

test('Atmetami netinkami duomenys, pakartotinė registracija ir pasibaigusi sesija', async () => {
  assert.equal((await auth('register', { ...account, password: 'abc' })).status, 400);
  assert.equal((await auth('register', { ...account, email: 'abc' })).status, 400);
  const response = await auth('register', account);
  const cookie = response.headers.get('set-cookie').split(';')[0];
  assert.equal(
    (await auth('register', { ...account, email: account.email.toUpperCase() })).status,
    409,
  );
  assert.equal((await auth('login', { ...account, password: 'wrong-pass' })).status, 401);
  db.exec('UPDATE auth_sessions SET expires_at = 0');
  assert.equal((await (await auth('session', undefined, cookie)).json()).user, null);
});

async function register(email) {
  const result = await auth('register', { ...account, email });
  assert.equal(result.status, 201);
  return result.headers.get('set-cookie').split(';')[0];
}

function reserve(cookie, method, id, body) {
  const path = '/api/reservations' + (id == null ? '' : '/' + id);
  return fetch(new URL(path, url), {
    method,
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function slots() {
  return db
    .prepare(
      "SELECT id FROM sessions WHERE room_id = 1 AND start_time >= date('now', 'localtime', '+1 day') ORDER BY start_time LIMIT 2",
    )
    .all();
}

test('Savininkas gali sukurti, peržiūrėti, keisti ir atšaukti rezervaciją', async () => {
  const cookie = await register(account.email);
  const [a, b] = slots();
  const created = await reserve(cookie, 'POST', null, { sessionId: a.id, players: 2 });
  assert.equal(created.status, 201);
  const { reservation } = await created.json();
  const { id } = reservation;
  assert.equal(reservation.roomName, 'Švyturio paslaptis');
  assert.deepEqual(await (await reserve(cookie, 'GET')).json(), { reservations: [reservation] });
  const path = url + '/1/sessions?date=' + reservation.startTime.slice(0, 10);
  const availability = async (cookie) =>
    (await (await fetch(path, { headers: { cookie } })).json()).sessions[0];
  assert.equal((await availability(cookie)).mine, true);
  assert.equal((await availability('')).mine, false);
  const edited = await reserve(cookie, 'PUT', id, { sessionId: a.id, players: 5 });
  assert.equal(edited.status, 200);
  assert.equal((await edited.json()).reservation.players, 5);
  assert.equal((await reserve(cookie, 'PUT', id, { sessionId: b.id, players: 3 })).status, 200);
  assert.equal((await availability(cookie)).booked, false);
  assert.equal((await (await reserve(cookie, 'GET', id)).json()).reservation.sessionId, b.id);
  assert.equal((await reserve(cookie, 'DELETE', id)).status, 204);
  assert.equal((await reserve(cookie, 'GET', id)).status, 404);
});

test('Svečias ir kita paskyra negali valdyti svetimos rezervacijos', async () => {
  const owner = await register(account.email);
  const other = await register('b@example.test');
  const body = { sessionId: slots()[0].id, players: 3 };
  const { reservation } = await (await reserve(owner, 'POST', null, body)).json();
  assert.equal((await reserve('', 'GET')).status, 401);
  assert.equal((await reserve('', 'POST', null, body)).status, 401);
  assert.deepEqual(await (await reserve(other, 'GET')).json(), { reservations: [] });
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const data = method === 'PUT' ? body : undefined;
    assert.equal((await reserve('', method, reservation.id, data)).status, 401);
    assert.equal((await reserve(other, method, reservation.id, data)).status, 404);
  }
  assert.deepEqual(await (await reserve(owner, 'GET', reservation.id)).json(), { reservation });
});

test('Atmetamas netinkamas seansas, dalyvių skaičius ar nurodytas savininkas', async () => {
  const cookie = await register(account.email);
  const body = { sessionId: slots()[0].id, players: 3 };
  for (const invalid of [
    { players: 1 },
    { players: 6 },
    { players: 2.5 },
    { players: '3' },
    { sessionId: 9999 },
    { userId: 2 },
  ]) {
    assert.equal((await reserve(cookie, 'POST', null, { ...body, ...invalid })).status, 400);
  }
  assert.deepEqual(await (await reserve(cookie, 'GET')).json(), { reservations: [] });
});

test('Iš dviejų paskyrų tą patį laiką gauna viena, nepavykus pakeitimui išlieka ankstesnis įrašas', async () => {
  const cookies = [await register(account.email), await register('b@example.test')];
  const [a, b] = slots();
  const body = { sessionId: a.id, players: 3 };
  const results = await Promise.all(cookies.map((c) => reserve(c, 'POST', null, body)));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const other = cookies[results.findIndex((r) => r.status === 409)];
  const { reservation } = await (
    await reserve(other, 'POST', null, { sessionId: b.id, players: 4 })
  ).json();
  assert.equal((await reserve(other, 'PUT', reservation.id, body)).status, 409);
  assert.deepEqual(await (await reserve(other, 'GET', reservation.id)).json(), { reservation });
});

test('Registruojantis slaptažodis negali sutapti su el. paštu', async () => {
  for (const password of [account.email, account.email.toUpperCase()]) {
    const response = await auth('register', { ...account, password });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /sutapti/);
  }
  assert.equal((await auth('register', account)).status, 201);
});

test('Prasidėjusio seanso negalima rezervuoti ar pasirinkti keičiant laiką', async () => {
  const cookie = await register(account.email);
  const slot = db
    .prepare(
      `INSERT INTO sessions (room_id, start_time)
    VALUES (1, strftime('%Y-%m-%dT%H:%M','now','localtime','-1 day')) RETURNING id, start_time`,
    )
    .get();
  const day = await get('/1/sessions?date=' + slot.start_time.slice(0, 10));
  assert.equal(day.sessions[0].started, true);
  const past = { sessionId: slot.id, players: 3 };
  assert.equal((await reserve(cookie, 'POST', null, past)).status, 409);
  const future = { sessionId: slots()[0].id, players: 3 };
  const { reservation } = await (await reserve(cookie, 'POST', null, future)).json();
  assert.equal((await reserve(cookie, 'PUT', reservation.id, past)).status, 409);
  assert.deepEqual(await (await reserve(cookie, 'GET', reservation.id)).json(), { reservation });
});
