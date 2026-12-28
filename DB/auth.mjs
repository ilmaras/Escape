import { readJson } from './read-json.mjs';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const lifetime = 3600;
const digest = (value) => createHash('sha256').update(value).digest('hex');

function sessionKey(request) {
  const match = request.headers.cookie?.match(/(?:^|;\s*)escape_session=([a-f0-9]{64})(?:;|$)/);
  return match ? digest(match[1]) : null;
}

function cookie(response, token, age) {
  response.setHeader(
    'Set-Cookie',
    `escape_session=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${age}`,
  );
}

async function credentials(request) {
  const data = await readJson(request);
  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : '';
  const password = data?.password;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) return null;
  return { email, password };
}

export function createAuth(db) {
  // Sesija galioja, jei sutampa rakto maisa ir dar nepasibaige galiojimo laikas
  const lookup = db.prepare(`
    SELECT u.id, u.email, s.expires_at AS expiresAt
    FROM users u JOIN auth_sessions s ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `);
  const remove = db.prepare('DELETE FROM auth_sessions WHERE token_hash = ? OR expires_at <= ?');
  const insert = db.prepare(`
    INSERT INTO users (email, password_hash, salt) VALUES (?, ?, ?)
    ON CONFLICT(email) DO NOTHING RETURNING id, email
  `);
  const find = db.prepare('SELECT * FROM users WHERE email = ?');
  const save = db.prepare(
    'INSERT INTO auth_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
  );

  function session(request) {
    return lookup.get(sessionKey(request), Date.now()) ?? null;
  }

  async function handle(request, response, path, send) {
    if (!['session', 'logout', 'register', 'login'].includes(path)) {
      return send(404, { error: 'Adresas nerastas.' });
    }
    const method = path === 'session' ? 'GET' : 'POST';
    if (request.method !== method) {
      response.setHeader('Allow', method);
      return send(405, { error: 'Netinkamas užklausos metodas.' });
    }
    if (path === 'session') return send(200, { user: session(request) });
    if (path === 'logout') {
      remove.run(sessionKey(request), Date.now());
      cookie(response, '', 0);
      return send(200, { user: null });
    }

    const input = await credentials(request);
    if (!input) return send(400, { error: 'Patikrinkite el. paštą ir slaptažodį.' });
    const { email, password } = input;
    let user;
    if (path === 'register') {
      if (password.trim().toLowerCase() === email) {
        return send(400, { error: 'Slaptažodis negali sutapti su el. paštu.' });
      }
      // Kiekvienos paskyros druska - 16 atsitiktiniu baitu (32 hex simboliai)
      const salt = randomBytes(16).toString('hex');
      // scrypt sukuria 64 baitu slaptazodzio maisa (128 hex simboliai)
      const hash = await derive(password, salt, 64);
      user = insert.get(email, hash.toString('hex'), salt);
      if (!user) return send(409, { error: 'Šis el. paštas jau užregistruotas.' });
    } else {
      user = find.get(email);
      // Su issaugota druska perskaiciuojame slaptazodzio maisa ir palyginame su irasytaja
      const hash = await derive(password, user?.salt ?? randomBytes(16).toString('hex'), 64);
      if (!user || !timingSafeEqual(hash, Buffer.from(user.password_hash, 'hex'))) {
        return send(401, { error: 'Neteisingas el. paštas arba slaptažodis.' });
      }
    }

    // Slaptuke siunciamas 32 baitu sesijos raktas (64 hex simboliai)
    const token = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + lifetime * 1000;
    remove.run(sessionKey(request), Date.now());
    // Bazeje saugoma tik rakto SHA-256 maisa (32 baitai)
    save.run(user.id, digest(token), expiresAt);
    cookie(response, token, lifetime);
    send(path === 'register' ? 201 : 200, { user: { id: user.id, email, expiresAt } });
  }
  return { session, handle };
}
