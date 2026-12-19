import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { rowToProfile } from './profile.js';

const router = Router();
router.use(requireAuth);

const wants = (lookingFor, gender) =>
  lookingFor === 'everyone' ||
  (lookingFor === 'men' && gender === 'man') ||
  (lookingFor === 'women' && gender === 'woman');

const shuffle = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// People from MY college who I haven't swiped on, who fit my preference and I fit theirs.
router.get('/discover', async (req, res) => {
  const me = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  if (!me) throw new HttpError(409, 'Complete your profile first', { needsProfile: true });
  const myInterests = new Set(JSON.parse(me.interests));

  const rows = await db
    .prepare(
      `SELECT u.id, u.name, p.*
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE u.college = @college AND u.verified = 1 AND u.id != @me
         AND NOT EXISTS (SELECT 1 FROM swipes s WHERE s.from_id = @me AND s.to_id = u.id)
         AND NOT EXISTS (SELECT 1 FROM blocks b
                         WHERE (b.blocker_id = @me AND b.blocked_id = u.id)
                            OR (b.blocker_id = u.id AND b.blocked_id = @me))
       ORDER BY RANDOM() LIMIT 100`,
    )
    .all({ college: req.user.college, me: req.user.id });

  const cards = rows
    .filter((r) => wants(me.looking_for, r.gender) && wants(r.looking_for, me.gender))
    .map((r) => {
      const profile = rowToProfile(r);
      const shared = profile.interests.filter((i) => myInterests.has(i));
      return { id: r.id, name: r.name, ...profile, shared };
    })
    // People you share more interests with come first; ties stay random.
    .sort((a, b) => b.shared.length - a.shared.length);

  const top = cards.slice(0, 10);
  res.json({ cards: shuffle(top.slice(0, 3)).concat(top.slice(3)), remaining: cards.length });
});

router.post('/swipes', async (req, res) => {
  const { toId, action } = z
    .object({ toId: z.number().int().positive(), action: z.enum(['like', 'pass']) })
    .parse(req.body);

  const target = await db
    .prepare('SELECT id, name, college FROM users WHERE id = ? AND verified = 1')
    .get(toId);
  if (!target || target.college !== req.user.college || target.id === req.user.id) {
    throw new HttpError(404, 'Person not found');
  }
  const blocked = await db
    .prepare(
      `SELECT 1 AS ok FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`,
    )
    .get(req.user.id, toId, toId, req.user.id);
  if (blocked) throw new HttpError(404, 'Person not found');

  const matchId = await db.transaction(async (tx) => {
    await tx
      .prepare(
        `INSERT INTO swipes (from_id, to_id, action) VALUES (?, ?, ?)
         ON CONFLICT(from_id, to_id) DO UPDATE SET action = excluded.action`,
      )
      .run(req.user.id, toId, action);

    if (action !== 'like') return null;
    const theyLiked = await tx
      .prepare(`SELECT 1 AS ok FROM swipes WHERE from_id = ? AND to_id = ? AND action = 'like'`)
      .get(toId, req.user.id);
    if (!theyLiked) return null;

    const [a, b] = [req.user.id, toId].sort((x, y) => x - y);
    await tx.prepare('INSERT OR IGNORE INTO matches (user_a, user_b) VALUES (?, ?)').run(a, b);
    return (await tx.prepare('SELECT id FROM matches WHERE user_a = ? AND user_b = ?').get(a, b)).id;
  });

  if (!matchId) return res.json({ matched: false });

  const p = await db.prepare('SELECT avatar FROM profiles WHERE user_id = ?').get(toId);
  res.json({ matched: true, match: { id: matchId, user: { id: target.id, name: target.name, avatar: p?.avatar } } });
});

export default router;
