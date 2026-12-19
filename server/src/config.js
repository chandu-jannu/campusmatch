import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
const dbFile = process.env.DB_FILE || path.join(here, '..', 'data', 'campusmatch.db');

// In production JWT_SECRET must be provided. Otherwise a random secret is generated once
// and stored next to the database, so sessions survive restarts and are not guessable.
function loadJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (isProd) throw new Error('JWT_SECRET must be set in production');
  const file = path.join(path.dirname(dbFile), '.jwt-secret');
  try {
    const saved = fs.readFileSync(file, 'utf8').trim();
    if (saved.length >= 32) return saved;
  } catch {
    /* first run */
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  isProd,
  jwtSecret: loadJwtSecret(),
  dbFile,
  // Hosted database (Turso). When the URL is empty the local SQLite file above is used.
  turso: {
    url: process.env.TURSO_DATABASE_URL || '',
    authToken: process.env.TURSO_AUTH_TOKEN || '',
  },
  // Show verification codes on screen instead of emailing them. Always on outside production.
  // In production it must be switched on explicitly (DEV_CODES=1) and is for private demos only.
  devCodes: process.env.DEV_CODES === '1' || !isProd,
  clientOrigin: process.env.CLIENT_ORIGIN || '',
  clientDist: path.join(here, '..', '..', 'client', 'dist'),
};
