import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase } from './sqlite.mjs';

test('Kiekvienas kambarys turi septynių dienų tvarkaraštį', (t) => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  const days = db
    .prepare(
      `
    SELECT room_id, date(start_time) AS day, count(*) AS total
    FROM sessions GROUP BY room_id, day
  `,
    )
    .all();
  assert.equal(days.length, 28);
  assert.ok(days.every((row) => row.total === 4));
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  assert.throws(
    () => db.exec("INSERT INTO sessions (room_id, start_time) VALUES (999, '2030-01-01T12:00')"),
    /FOREIGN KEY/,
  );
});

test('Užimto laiko negalima rezervuoti, o nepavykus pakeitimui išlieka senas laikas', (t) => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  db.exec(`
    INSERT INTO users (id, email, password_hash, salt)
    VALUES (1, 'a@example.test', 'a', 'x'), (2, 'b@example.test', 'b', 'y');
  `);
  const [a, b] = db.prepare('SELECT id FROM sessions ORDER BY id LIMIT 2').all();
  const reserve = db.prepare(
    'INSERT INTO reservations (session_id, user_id, players) VALUES (?, ?, 3)',
  );
  reserve.run(a.id, 1);
  assert.throws(() => reserve.run(a.id, 2), /UNIQUE/);
  reserve.run(b.id, 2);
  const change = db.prepare('UPDATE reservations SET session_id = ? WHERE user_id = 2');
  assert.throws(() => change.run(a.id), /UNIQUE/);
  const current = db.prepare('SELECT session_id FROM reservations WHERE user_id = 2');
  assert.equal(current.get().session_id, b.id);
  db.exec('DELETE FROM reservations WHERE user_id = 1');
  change.run(a.id);
  assert.equal(current.get().session_id, a.id);
});
