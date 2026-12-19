import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { removeConnection } from '../lib/cleanup.js';

const router = Router();
router.use(requireAuth);

async function assertOtherUser(me, userId) {
  if (userId === me) throw new HttpError(400, 'You cannot do that to yourself');
  if (!(await db.prepare('SELECT 1 AS ok FROM users WHERE id = ?').get(userId))) {
    throw new HttpError(404, 'Person not found');
  }
}

router.post('/block', async (req, res) => {
  const { userId } = z.object({ userId: z.number().int().positive() }).parse(req.body);
  await assertOtherUser(req.user.id, userId);
  await db.transaction(async (tx) => {
    await tx.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id) VALUES (?, ?)').run(req.user.id, userId);
    await removeConnection(tx, req.user.id, userId);
  });
  res.json({ ok: true });
});

router.post('/report', async (req, res) => {
  const { userId, reason } = z
    .object({
      userId: z.number().int().positive(),
      reason: z.string().trim().min(3, 'Tell us briefly what happened').max(500),
    })
    .parse(req.body);
  await assertOtherUser(req.user.id, userId);
  await db.transaction(async (tx) => {
    await tx.prepare('INSERT INTO reports (reporter_id, reported_id, reason) VALUES (?, ?, ?)').run(req.user.id, userId, reason);
    await tx.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id) VALUES (?, ?)').run(req.user.id, userId);
    await removeConnection(tx, req.user.id, userId);
  });
  res.json({ ok: true });
});

export default router;
