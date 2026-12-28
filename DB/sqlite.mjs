import { DatabaseSync } from 'node:sqlite';

const demoRooms = [
  [
    1,
    'Švyturio paslaptis',
    'Švyturys užgeso. Iššifruokite prižiūrėtojo užrašus ir įžiebkite šviesą, kol laivas nepasiekė uolų.',
    'images/svyturys.jpg',
    2,
    60,
    2,
    5,
    50,
  ],
  [
    2,
    'Gintaro byla',
    'Iš muziejaus dingo gintaro kolekcija. Atsekite vagies maršrutą pagal eksponatų korteles.',
    'images/gintaras.jpg',
    3,
    60,
    2,
    6,
    60,
  ],
  [
    3,
    'Paskutinis reisas',
    'Užrakintame kapitono kajutės seife liko laivo koordinatės. Raskite kodą, kol nenutrūko radijo ryšys.',
    'images/reisas.jpg',
    4,
    75,
    3,
    6,
    70,
  ],
  [
    4,
    'Laikrodininko dirbtuvės',
    'Visi miesto laikrodžiai sustojo skirtingu metu. Nustatykite, kuri rodyklių kombinacija atrakins dirbtuves.',
    'images/laikrodziai.jpg',
    5,
    90,
    3,
    5,
    80,
  ],
];

function seedDemo(database) {
  const addRoom = database.prepare(`
    INSERT INTO rooms (id, name, description, image, difficulty, duration, min_players, max_players, price)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO NOTHING
  `);
  // Kiekvienam kambariui papildome 7 dienu tvarkarasti be pasikartojanciu laiku
  const addSession = database.prepare(`
    INSERT INTO sessions (room_id, start_time)
    VALUES (?, date(?, ?) || 'T' || ?)
    ON CONFLICT(room_id, start_time) DO NOTHING
  `);
  const { today } = database.prepare("SELECT date('now', 'localtime') AS today").get();
  for (const room of demoRooms) {
    addRoom.run(...room);
    for (let day = 0; day < 7; day++) {
      for (const time of ['12:00', '15:00', '18:00', '20:00']) {
        addSession.run(room[0], today, `+${day} days`, time);
      }
    }
  }
}

export function openDatabase(path = new URL('./data/escape.db', import.meta.url)) {
  const database = new DatabaseSync(path);
  try {
    // Lenteliu kurimas ir demonstraciniu duomenu irasymas vyksta vienoje transakcijoje
    database.exec(`
      PRAGMA foreign_keys = ON;
      BEGIN;
      CREATE TABLE IF NOT EXISTS rooms (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL CHECK (length(trim(name)) > 0),
        description TEXT NOT NULL,
        image TEXT NOT NULL,
        difficulty INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
        duration INTEGER NOT NULL CHECK (duration > 0),
        min_players INTEGER NOT NULL CHECK (min_players > 0),
        max_players INTEGER NOT NULL CHECK (max_players >= min_players),
        price INTEGER NOT NULL CHECK (price >= 0)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY,
        room_id INTEGER NOT NULL REFERENCES rooms(id),
        start_time TEXT NOT NULL CHECK (strftime('%Y-%m-%dT%H:%M', start_time) IS start_time),
        UNIQUE (room_id, start_time)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS auth_sessions (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS reservations (
        id INTEGER PRIMARY KEY,
        session_id INTEGER NOT NULL UNIQUE REFERENCES sessions(id),
        user_id INTEGER NOT NULL REFERENCES users(id),
        players INTEGER NOT NULL CHECK (players > 0)
      ) STRICT;
    `);
    seedDemo(database);
    database.exec('COMMIT');
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

if (import.meta.main) {
  openDatabase().close();
}
