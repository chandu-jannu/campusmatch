import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

test('an older database without verify_attempts is upgraded in place', async () => {
  const file = path.join(os.tmpdir(), `campusmatch-old-${Date.now()}.db`);
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    name TEXT NOT NULL, college TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0,
    verify_code TEXT, verify_expires INTEGER, created_at TEXT NOT NULL DEFAULT 'x')`);
  old.exec(`INSERT INTO users (email, password_hash, name, college, verified) VALUES ('a@b.edu','h','A','b.edu',1)`);
  old.close();

  process.env.DB_FILE = file;
  if (process.env.TEST_LIBSQL) process.env.TURSO_DATABASE_URL = `file:${file}`;
  const { db } = await import('../db.js');
  const cols = (await db.prepare('PRAGMA table_info(users)').all()).map((c) => c.name);
  assert.ok(cols.includes('verify_attempts'));
  assert.equal((await db.prepare('SELECT verify_attempts AS n FROM users').get()).n, 0); // existing user kept
});
