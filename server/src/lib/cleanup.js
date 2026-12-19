// Explicit deletes (instead of relying on ON DELETE CASCADE), so behaviour is identical on every
// database backend. `tx` is a transaction from db.transaction().

export async function deleteMatch(tx, matchId) {
  await tx.prepare('DELETE FROM messages WHERE match_id = ?').run(matchId);
  await tx.prepare('DELETE FROM matches WHERE id = ?').run(matchId);
}

export async function removeConnection(tx, a, b) {
  const [x, y] = [a, b].sort((m, n) => m - n);
  const match = await tx.prepare('SELECT id FROM matches WHERE user_a = ? AND user_b = ?').get(x, y);
  if (match) await deleteMatch(tx, match.id);
}

export async function deleteUser(tx, userId) {
  await tx
    .prepare('DELETE FROM messages WHERE match_id IN (SELECT id FROM matches WHERE user_a = ? OR user_b = ?)')
    .run(userId, userId);
  await tx.prepare('DELETE FROM messages WHERE sender_id = ?').run(userId);
  await tx.prepare('DELETE FROM matches WHERE user_a = ? OR user_b = ?').run(userId, userId);
  await tx.prepare('DELETE FROM swipes WHERE from_id = ? OR to_id = ?').run(userId, userId);
  await tx.prepare('DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?').run(userId, userId);
  await tx.prepare('DELETE FROM reports WHERE reporter_id = ? OR reported_id = ?').run(userId, userId);
  await tx.prepare('DELETE FROM profiles WHERE user_id = ?').run(userId);
  await tx.prepare('DELETE FROM users WHERE id = ?').run(userId);
}
