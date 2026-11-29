// Accounts Durable Object (one instance): users, sessions, group memberships, login rate limits.
// Password hashing runs here because Durable Objects have enough CPU time for it.
import { DurableObject } from 'cloudflare:workers';
import { hashPassword, randomId, randomToken, same, sha256 } from './crypto.js';

const DAY = 86_400_000;
const SESSION_DAYS = 365;
const LIMITS = { login: [10, 15 * 60_000], register: [20, 60 * 60_000] };
const DUMMY = { salt: '00'.repeat(16), iterations: 100_000 };

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email_hash TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL,
        pw_salt TEXT NOT NULL, pw_iter INTEGER NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
      CREATE TABLE IF NOT EXISTS memberships (user_id TEXT NOT NULL, group_id TEXT NOT NULL, joined INTEGER NOT NULL, PRIMARY KEY (user_id, group_id));
      CREATE TABLE IF NOT EXISTS attempts (key TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS attempts_key ON attempts(key, at);
    `);
    if (!this.sql.exec('PRAGMA table_info(sessions)').toArray().some((c) => c.name === 'remember')) {
      this.sql.exec('ALTER TABLE sessions ADD COLUMN remember INTEGER NOT NULL DEFAULT 1');
    }
  }

  /** Counts an attempt; false when over the limit. */
  #allow(kind, keys) {
    const [max, window] = LIMITS[kind];
    const now = Date.now();
    this.sql.exec('DELETE FROM attempts WHERE at < ?', now - DAY);
    let ok = true;
    for (const k of keys) {
      const key = `${kind}:${k}`;
      const n = this.sql.exec('SELECT COUNT(*) AS n FROM attempts WHERE key = ? AND at > ?', key, now - window).one().n;
      if (n >= max) ok = false;
      this.sql.exec('INSERT INTO attempts (key, at) VALUES (?, ?)', key, now);
    }
    return ok;
  }

  #session(userId, remember) {
    const token = randomToken();
    return sha256(token).then((h) => {
      const now = Date.now();
      this.sql.exec('INSERT INTO sessions (token_hash, user_id, created, seen, remember) VALUES (?, ?, ?, ?, ?)', h, userId, now, now, remember ? 1 : 0);
      return token;
    });
  }

  #user(id) {
    const u = this.sql.exec('SELECT id, name FROM users WHERE id = ?', id).toArray()[0];
    return u ? { id: u.id, name: u.name } : null;
  }

  async register({ emailHash, password, name, ip, remember }) {
    if (!this.#allow('register', [ip])) return { error: 'limit' };
    if (this.sql.exec('SELECT 1 FROM users WHERE email_hash = ?', emailHash).toArray().length) return { error: 'taken' };
    const pw = await hashPassword(password);
    const id = randomId();
    this.sql.exec('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?, ?)', id, emailHash, pw.hash, pw.salt, pw.iterations, name, Date.now());
    return { user: this.#user(id), token: await this.#session(id, remember) };
  }

  async login({ emailHash, password, ip, remember }) {
    if (!this.#allow('login', [ip, emailHash])) return { error: 'limit' };
    const row = this.sql.exec('SELECT * FROM users WHERE email_hash = ?', emailHash).toArray()[0];
    // Same work for unknown e-mails, so timing does not reveal which addresses exist.
    const pw = await hashPassword(password, row?.pw_salt ?? DUMMY.salt, row?.pw_iter ?? DUMMY.iterations);
    if (!row || !same(pw.hash, row.pw_hash)) return { error: 'wrong' };
    return { user: this.#user(row.id), token: await this.#session(row.id, remember) };
  }

  /** User for a session token hash; refreshes the sliding expiry at most once a day. */
  session(tokenHash) {
    const s = this.sql.exec('SELECT * FROM sessions WHERE token_hash = ?', tokenHash).toArray()[0];
    if (!s) return null;
    const now = Date.now();
    // Not remembered: the cookie ends with the app; the server side expires after 2 days without use.
    if (now - s.seen > (s.remember ? SESSION_DAYS : 2) * DAY) {
      this.sql.exec('DELETE FROM sessions WHERE token_hash = ?', tokenHash);
      return null;
    }
    const refresh = now - s.seen > DAY;
    if (refresh) this.sql.exec('UPDATE sessions SET seen = ? WHERE token_hash = ?', now, tokenHash);
    const user = this.#user(s.user_id);
    return user && { user, refresh, remember: !!s.remember };
  }

  logout(tokenHash) {
    this.sql.exec('DELETE FROM sessions WHERE token_hash = ?', tokenHash);
  }

  logoutAll(userId) {
    this.sql.exec('DELETE FROM sessions WHERE user_id = ?', userId);
  }

  rename(userId, name) {
    this.sql.exec('UPDATE users SET name = ? WHERE id = ?', name, userId);
    return this.#user(userId);
  }

  async changePassword({ userId, old, password, ip }) {
    if (!this.#allow('login', [ip, userId])) return { error: 'limit' };
    const row = this.sql.exec('SELECT * FROM users WHERE id = ?', userId).toArray()[0];
    const check = await hashPassword(old, row.pw_salt, row.pw_iter);
    if (!same(check.hash, row.pw_hash)) return { error: 'wrong' };
    const pw = await hashPassword(password);
    this.sql.exec('UPDATE users SET pw_hash = ?, pw_salt = ?, pw_iter = ? WHERE id = ?', pw.hash, pw.salt, pw.iterations, userId);
    return { ok: true };
  }

  addMembership(userId, groupId) {
    this.sql.exec('INSERT OR IGNORE INTO memberships VALUES (?, ?, ?)', userId, groupId, Date.now());
  }

  removeGroup(groupId) {
    this.sql.exec('DELETE FROM memberships WHERE group_id = ?', groupId);
  }

  groups(userId) {
    return this.sql.exec('SELECT group_id FROM memberships WHERE user_id = ? ORDER BY joined DESC', userId).toArray().map((r) => r.group_id);
  }
}
