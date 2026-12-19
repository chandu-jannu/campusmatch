import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { db } from '../db.js';
import { config } from '../config.js';
import { HttpError } from '../middleware/error.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { collegeFromEmail, collegeLabel } from '../lib/college.js';
import { deleteUser } from '../lib/cleanup.js';

const router = Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isProd ? 30 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again later' },
});

const MAX_CODE_ATTEMPTS = 5;
const email = z.string().trim().toLowerCase().email('Enter a valid email address');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  college: collegeLabel(u.college),
});

async function issueCode(userId, address) {
  const code = String(crypto.randomInt(100000, 1000000));
  await db
    .prepare('UPDATE users SET verify_code = ?, verify_expires = ?, verify_attempts = 0 WHERE id = ?')
    .run(sha(code), Date.now() + 15 * 60 * 1000, userId);
  // TODO(email step): send `code` to `address` with an email provider. Until then codes are only
  // shown on screen, and only when config.devCodes is on.
  if (!config.isProd) console.log(`[verify] code for ${address}: ${code}`);
  return code;
}

router.post('/signup', limiter, async (req, res) => {
  const data = z
    .object({
      name: z.string().trim().min(2, 'Name is too short').max(40, 'Name is too long'),
      email,
      password: z.string().min(8, 'Password must be at least 8 characters').max(100),
    })
    .parse(req.body);

  const college = collegeFromEmail(data.email);
  const existing = await db.prepare('SELECT id, verified FROM users WHERE email = ?').get(data.email);
  if (existing?.verified) throw new HttpError(409, 'An account with this email already exists');

  const hash = bcrypt.hashSync(data.password, 10);
  let userId;
  if (existing) {
    await db
      .prepare('UPDATE users SET name = ?, password_hash = ?, college = ? WHERE id = ?')
      .run(data.name, hash, college, existing.id);
    userId = existing.id;
  } else {
    const info = await db
      .prepare('INSERT INTO users (email, password_hash, name, college) VALUES (?, ?, ?, ?)')
      .run(data.email, hash, data.name, college);
    userId = info.lastInsertRowid;
  }

  const code = await issueCode(userId, data.email);
  res.status(201).json({
    ok: true,
    email: data.email,
    college: collegeLabel(college),
    ...(config.devCodes ? { devCode: code } : {}),
  });
});

router.post('/resend', limiter, async (req, res) => {
  const { email: address } = z.object({ email }).parse(req.body);
  const user = await db.prepare('SELECT id, verified FROM users WHERE email = ?').get(address);
  let code;
  if (user && !user.verified) code = await issueCode(user.id, address);
  // Same response either way so emails can't be enumerated.
  res.json({ ok: true, ...(config.devCodes && code ? { devCode: code } : {}) });
});

router.post('/verify', limiter, async (req, res) => {
  const data = z
    .object({ email, code: z.string().trim().length(6, 'Enter the 6-digit code') })
    .parse(req.body);

  const user = await db.prepare('SELECT * FROM users WHERE email = ?').get(data.email);
  if (!user || !user.verify_code || user.verify_expires < Date.now()) {
    throw new HttpError(400, 'Invalid or expired code');
  }
  if (user.verify_attempts >= MAX_CODE_ATTEMPTS) {
    throw new HttpError(429, 'Too many wrong codes. Tap "Resend code" to get a new one.');
  }
  if (user.verify_code !== sha(data.code)) {
    await db.prepare('UPDATE users SET verify_attempts = verify_attempts + 1 WHERE id = ?').run(user.id);
    throw new HttpError(400, 'Invalid or expired code');
  }

  await db
    .prepare('UPDATE users SET verified = 1, verify_code = NULL, verify_expires = NULL WHERE id = ?')
    .run(user.id);
  res.json({ token: signToken(user.id), user: publicUser(user) });
});

router.post('/login', limiter, async (req, res) => {
  const data = z.object({ email, password: z.string().min(1, 'Enter your password') }).parse(req.body);
  const user = await db.prepare('SELECT * FROM users WHERE email = ?').get(data.email);

  if (!user || !bcrypt.compareSync(data.password, user.password_hash)) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  if (!user.verified) {
    throw new HttpError(403, 'Please verify your college email first', { needsVerification: true });
  }
  res.json({ token: signToken(user.id), user: publicUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const hasProfile = !!(await db.prepare('SELECT 1 AS ok FROM profiles WHERE user_id = ?').get(user.id));
  res.json({ user: publicUser(user), hasProfile });
});

// Permanently deletes the account and everything tied to it (profile, swipes, matches, chats).
router.delete('/me', requireAuth, async (req, res) => {
  const { password } = z.object({ password: z.string().min(1, 'Enter your password') }).parse(req.body);
  const user = await db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  // 403, not 401: the client treats 401 as "session expired" and logs out.
  if (!bcrypt.compareSync(password, user.password_hash)) throw new HttpError(403, 'Incorrect password');
  await db.transaction((tx) => deleteUser(tx, req.user.id));
  res.json({ ok: true });
});

export default router;
