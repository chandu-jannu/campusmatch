// Database layer. One async API, two backends:
//   * local file  -> Node's built-in SQLite (node:sqlite). Used on your phone / laptop.
//   * Turso       -> hosted SQLite over HTTP (@libsql/client). Used on Vercel.
// Pick Turso by setting TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN).
//
// Usage:  await db.prepare('SELECT ... WHERE id = ?').get(1)      (also .all / .run)
//         await db.transaction(async (tx) => { await tx.prepare(...).run(...) })
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

const NOW = `strftime('%Y-%m-%dT%H:%M:%fZ','now')`;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    email           TEXT NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    name            TEXT NOT NULL,
    college         TEXT NOT NULL,
    verified        INTEGER NOT NULL DEFAULT 0,
    verify_code     TEXT,
    verify_expires  INTEGER,
    verify_attempts INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT NOT NULL DEFAULT (${NOW})
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_college ON users(college)`,
  `CREATE TABLE IF NOT EXISTS profiles (
    user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    age         INTEGER NOT NULL,
    gender      TEXT NOT NULL,
    looking_for TEXT NOT NULL,
    branch      TEXT NOT NULL,
    year        INTEGER NOT NULL,
    bio         TEXT NOT NULL DEFAULT '',
    interests   TEXT NOT NULL DEFAULT '[]',
    avatar      TEXT NOT NULL DEFAULT 'sunset',
    updated_at  TEXT NOT NULL DEFAULT (${NOW})
  )`,
  `CREATE TABLE IF NOT EXISTS swipes (
    from_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    to_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action     TEXT NOT NULL CHECK (action IN ('like','pass')),
    created_at TEXT NOT NULL DEFAULT (${NOW}),
    PRIMARY KEY (from_id, to_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_swipes_to ON swipes(to_id, action)`,
  `CREATE TABLE IF NOT EXISTS matches (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_a     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_b     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (${NOW}),
    UNIQUE (user_a, user_b),
    CHECK (user_a < user_b)
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id   INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    sender_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body       TEXT NOT NULL,
    read       INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_match ON messages(match_id, id)`,
  `CREATE TABLE IF NOT EXISTS blocks (
    blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (${NOW}),
    PRIMARY KEY (blocker_id, blocked_id)
  )`,
  `CREATE TABLE IF NOT EXISTS reports (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reported_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason      TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (${NOW})
  )`,
];

/** `.get(1, 2)` -> [1, 2];  `.get({ me: 1 })` -> { me: 1 }. undefined becomes NULL. */
function toParams(args) {
  if (args.length === 1 && args[0] && typeof args[0] === 'object' && !Array.isArray(args[0])) {
    return Object.fromEntries(Object.entries(args[0]).map(([k, v]) => [k, v === undefined ? null : v]));
  }
  return args.map((v) => (v === undefined ? null : v));
}

/** Wraps any { get, all, run } executor in the prepare(sql).get/all/run style. */
function withPrepare(exec) {
  return {
    prepare: (sql) => ({
      get: (...a) => exec.get(sql, toParams(a)),
      all: (...a) => exec.all(sql, toParams(a)),
      run: (...a) => exec.run(sql, toParams(a)),
    }),
  };
}

/* ---------------- local file backend (node:sqlite) ---------------- */
class LocalBackend {
  constructor(DatabaseSync, file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.raw = new DatabaseSync(file);
    this.raw.exec('PRAGMA journal_mode = WAL');
    this.raw.exec('PRAGMA foreign_keys = ON');
    this.lock = Promise.resolve();
    // Direct (unqueued) statements, also handed to transactions.
    this.direct = {
      get: async (sql, p) => {
        const row = this.#call(sql, 'get', p);
        return row ? { ...row } : undefined;
      },
      all: async (sql, p) => this.#call(sql, 'all', p).map((r) => ({ ...r })),
      run: async (sql, p) => {
        const r = this.#call(sql, 'run', p);
        return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
      },
    };
  }
  #call(sql, method, p) {
    const stmt = this.raw.prepare(sql);
    return Array.isArray(p) ? stmt[method](...p) : stmt[method](p);
  }
  // Every statement and transaction waits for the previous one, so a transaction
  // never has another request's statements mixed into it.
  #queue(fn) {
    const next = this.lock.then(fn);
    this.lock = next.catch(() => {});
    return next;
  }
  get = (sql, p) => this.#queue(() => this.direct.get(sql, p));
  all = (sql, p) => this.#queue(() => this.direct.all(sql, p));
  run = (sql, p) => this.#queue(() => this.direct.run(sql, p));
  async exec(statements) {
    for (const s of statements) this.raw.exec(s);
  }
  transaction(fn) {
    return this.#queue(async () => {
      this.raw.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(this.direct);
        this.raw.exec('COMMIT');
        return result;
      } catch (err) {
        this.raw.exec('ROLLBACK');
        throw err;
      }
    });
  }
}

/* ---------------- Turso / libsql backend ---------------- */
const plainRows = (rs) => rs.rows.map((r) => Object.fromEntries(rs.columns.map((c, i) => [c, r[i]])));

function libsqlExecutor(client) {
  return {
    all: async (sql, p) => plainRows(await client.execute({ sql, args: p })),
    get: async (sql, p) => plainRows(await client.execute({ sql, args: p }))[0],
    run: async (sql, p) => {
      const rs = await client.execute({ sql, args: p });
      return { changes: rs.rowsAffected, lastInsertRowid: rs.lastInsertRowid == null ? 0 : Number(rs.lastInsertRowid) };
    },
  };
}

class LibsqlBackend {
  constructor(client) {
    this.client = client;
    Object.assign(this, libsqlExecutor(client));
  }
  async exec(statements) {
    await this.client.batch(statements.map((sql) => ({ sql, args: [] })), 'write');
  }
  async transaction(fn) {
    const tx = await this.client.transaction('write');
    try {
      const result = await fn(libsqlExecutor(tx));
      await tx.commit();
      return result;
    } catch (err) {
      await tx.rollback().catch(() => {});
      throw err;
    } finally {
      tx.close();
    }
  }
}

async function createDb() {
  let backend;
  const { url, authToken } = config.turso;
  if (url) {
    // file: URLs (used by tests) need the native client; https/libsql URLs use the pure-JS web client.
    const { createClient } = await import(url.startsWith('file:') ? '@libsql/client' : '@libsql/client/web');
    backend = new LibsqlBackend(createClient({ url, authToken: authToken || undefined }));
  } else {
    const { DatabaseSync } = await import('node:sqlite');
    backend = new LocalBackend(DatabaseSync, config.dbFile);
  }

  const db = {
    backend,
    ...withPrepare(backend),
    /** Runs fn inside a transaction; commits on success, rolls back if it throws. */
    transaction: (fn) => backend.transaction((exec) => fn(withPrepare(exec))),
  };

  await backend.exec(SCHEMA);

  // Migration for databases created before verify_attempts existed.
  const cols = await db.prepare('PRAGMA table_info(users)').all();
  if (!cols.some((c) => c.name === 'verify_attempts')) {
    await db.prepare('ALTER TABLE users ADD COLUMN verify_attempts INTEGER NOT NULL DEFAULT 0').run();
  }
  return db;
}

export const db = await createDb();
