import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { rowToProfile } from './profile.js';
import { deleteMatch } from '../lib/cleanup.js';

const router = Router();
router.use(requireAuth);

async function ownMatch(matchId, userId) {
  const match = await db
    .prepare('SELECT * FROM matches WHERE id = ? AND (user_a = ? OR user_b = ?)')
    .get(matchId, userId, userId);
  if (!match) throw new HttpError(404, 'Match not found');
  return match;
}

router.get('/', async (req, res) => {
  const rows = await db
    .prepare(
      `SELECT m.id, m.created_at, u.id AS uid, u.name, p.avatar, p.age, p.branch, p.year,
         (SELECT body FROM messages WHERE match_id = m.id ORDER BY id DESC LIMIT 1) AS last_body,
         (SELECT created_at FROM messages WHERE match_id = m.id ORDER BY id DESC LIMIT 1) AS last_at,
         (SELECT COUNT(*) FROM messages WHERE match_id = m.id AND sender_id != @me AND read = 0) AS unread
       FROM matches m
       JOIN users u ON u.id = CASE WHEN m.user_a = @me THEN m.user_b ELSE m.user_a END
       JOIN profiles p ON p.user_id = u.id
       WHERE m.user_a = @me OR m.user_b = @me
       ORDER BY COALESCE(last_at, m.created_at) DESC`,
    )
    .all({ me: req.user.id });

  res.json({
    matches: rows.map((r) => ({
      id: r.id,
      matchedAt: r.created_at,
      user: { id: r.uid, name: r.name, avatar: r.avatar, age: r.age, branch: r.branch, year: r.year },
      lastMessage: r.last_body ? { body: r.last_body, at: r.last_at } : null,
      unread: r.unread,
    })),
  });
});

router.get('/:id', async (req, res) => {
  const match = await ownMatch(Number(req.params.id), req.user.id);
  const otherId = match.user_a === req.user.id ? match.user_b : match.user_a;
  const other = await db
    .prepare('SELECT u.id, u.name, p.* FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?')
    .get(otherId);
  res.json({ match: { id: match.id, matchedAt: match.created_at, user: { id: other.id, name: other.name, ...rowToProfile(other) } } });
});

router.get('/:id/messages', async (req, res) => {
  const match = await ownMatch(Number(req.params.id), req.user.id);
  const after = Number(req.query.after) || 0;
  const cols = 'id, sender_id AS senderId, body, created_at AS createdAt';
  const messages = after
    ? await db.prepare(`SELECT ${cols} FROM messages WHERE match_id = ? AND id > ? ORDER BY id LIMIT 200`).all(match.id, after)
    : await db
        .prepare(`SELECT * FROM (SELECT ${cols} FROM messages WHERE match_id = ? ORDER BY id DESC LIMIT 200) ORDER BY id`)
        .all(match.id);
  await db.prepare('UPDATE messages SET read = 1 WHERE match_id = ? AND sender_id != ? AND read = 0').run(match.id, req.user.id);
  res.json({ messages });
});

router.post('/:id/messages', async (req, res) => {
  const match = await ownMatch(Number(req.params.id), req.user.id);
  const { body } = z
    .object({ body: z.string().trim().min(1, 'Message is empty').max(1000, 'Message is too long') })
    .parse(req.body);

  const info = await db
    .prepare('INSERT INTO messages (match_id, sender_id, body) VALUES (?, ?, ?)')
    .run(match.id, req.user.id, body);
  const message = await db
    .prepare('SELECT id, sender_id AS senderId, body, created_at AS createdAt FROM messages WHERE id = ?')
    .get(info.lastInsertRowid);
  res.status(201).json({ message });
});

router.delete('/:id', async (req, res) => {
  const match = await ownMatch(Number(req.params.id), req.user.id);
  await db.transaction((tx) => deleteMatch(tx, match.id));
  res.json({ ok: true });
});

export default router;
