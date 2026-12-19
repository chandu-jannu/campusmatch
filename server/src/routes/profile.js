import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

export const AVATARS = ['sunset', 'ocean', 'forest', 'berry', 'sky', 'gold', 'lilac', 'mint'];

const profileSchema = z.object({
  age: z.number().int().min(18, 'You must be 18 or older').max(60),
  gender: z.enum(['man', 'woman', 'nonbinary']),
  lookingFor: z.enum(['men', 'women', 'everyone']),
  branch: z.string().trim().min(2, 'Add your course or branch').max(60),
  year: z.number().int().min(1).max(8),
  bio: z.string().trim().max(400, 'Bio can be at most 400 characters').default(''),
  interests: z
    .array(z.string().trim().min(1).max(24))
    .max(8, 'Pick up to 8 interests')
    .default([]),
  avatar: z.enum(AVATARS).default('sunset'),
});

export function rowToProfile(row) {
  return {
    age: row.age,
    gender: row.gender,
    lookingFor: row.looking_for,
    branch: row.branch,
    year: row.year,
    bio: row.bio,
    interests: JSON.parse(row.interests || '[]'),
    avatar: row.avatar,
  };
}

router.get('/', async (req, res) => {
  const row = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  res.json({ profile: row ? rowToProfile(row) : null });
});

router.put('/', async (req, res) => {
  const p = profileSchema.parse(req.body);
  const interests = [...new Set(p.interests.map((i) => i.toLowerCase()))];

  await db.prepare(
    `INSERT INTO profiles (user_id, age, gender, looking_for, branch, year, bio, interests, avatar)
     VALUES (@id, @age, @gender, @lookingFor, @branch, @year, @bio, @interests, @avatar)
     ON CONFLICT(user_id) DO UPDATE SET
       age = excluded.age, gender = excluded.gender, looking_for = excluded.looking_for,
       branch = excluded.branch, year = excluded.year, bio = excluded.bio,
       interests = excluded.interests, avatar = excluded.avatar,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).run({ ...p, id: req.user.id, interests: JSON.stringify(interests) });

  const row = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
  res.json({ profile: rowToProfile(row) });
});

export default router;
