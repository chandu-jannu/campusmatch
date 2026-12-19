import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

process.env.DB_FILE = path.join(os.tmpdir(), `campusmatch-test-${Date.now()}.db`);
if (process.env.TEST_LIBSQL) process.env.TURSO_DATABASE_URL = `file:${process.env.DB_FILE}`;

let server;
let base;

before(async () => {
  const { createApp } = await import('../app.js');
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function api(method, url, body, token) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

async function signup(name, email) {
  const s = await api('POST', '/api/auth/signup', { name, email, password: 'password123' });
  assert.equal(s.status, 201);
  const v = await api('POST', '/api/auth/verify', { email, code: s.data.devCode });
  assert.equal(v.status, 200);
  return { token: v.data.token, id: v.data.user.id };
}

const profile = (gender, lookingFor, interests) => ({
  age: 21, gender, lookingFor, branch: 'CS', year: 2, bio: 'hi', interests, avatar: 'ocean',
});

test('full flow: signup, college scoping, match, chat, block', async () => {
  // public email domains are rejected
  const bad = await api('POST', '/api/auth/signup', { name: 'Bad', email: 'x@gmail.com', password: 'password123' });
  assert.equal(bad.status, 400);

  const a = await signup('Asha', 'asha@iitx.ac.in');
  const b = await signup('Bilal', 'bilal@cs.iitx.ac.in'); // same campus, subdomain
  const c = await signup('Chen', 'chen@other.edu'); // different campus

  // must complete profile before discovering
  assert.equal((await api('GET', '/api/discover', null, a.token)).status, 409);

  // underage rejected
  assert.equal((await api('PUT', '/api/profile', { ...profile('woman', 'men', []), age: 17 }, a.token)).status, 400);

  assert.equal((await api('PUT', '/api/profile', profile('woman', 'men', ['chess']), a.token)).status, 200);
  assert.equal((await api('PUT', '/api/profile', profile('man', 'women', ['chess']), b.token)).status, 200);
  assert.equal((await api('PUT', '/api/profile', profile('man', 'women', ['chess']), c.token)).status, 200);

  // Asha sees only Bilal (same college, compatible), never Chen
  const d = await api('GET', '/api/discover', null, a.token);
  assert.deepEqual(d.data.cards.map((x) => x.name), ['Bilal']);
  assert.deepEqual(d.data.cards[0].shared, ['chess']);

  // cross-college swipe is refused
  assert.equal((await api('POST', '/api/swipes', { toId: c.id, action: 'like' }, a.token)).status, 404);

  // one-sided like is not a match, mutual like is
  assert.equal((await api('POST', '/api/swipes', { toId: b.id, action: 'like' }, a.token)).data.matched, false);
  const m = await api('POST', '/api/swipes', { toId: a.id, action: 'like' }, b.token);
  assert.equal(m.data.matched, true);
  const matchId = m.data.match.id;

  // chat
  assert.equal((await api('POST', `/api/matches/${matchId}/messages`, { body: 'Hey!' }, a.token)).status, 201);
  const list = await api('GET', '/api/matches', null, b.token);
  assert.equal(list.data.matches[0].unread, 1);
  assert.equal(list.data.matches[0].lastMessage.body, 'Hey!');
  const msgs = await api('GET', `/api/matches/${matchId}/messages`, null, b.token);
  assert.equal(msgs.data.messages.length, 1);

  // outsiders cannot read the chat
  assert.equal((await api('GET', `/api/matches/${matchId}/messages`, null, c.token)).status, 404);

  // block removes the match and hides each other
  assert.equal((await api('POST', '/api/safety/block', { userId: a.id }, b.token)).status, 200);
  assert.equal((await api('GET', '/api/matches', null, a.token)).data.matches.length, 0);
});

test('auth guards', async () => {
  assert.equal((await api('GET', '/api/discover')).status, 401);
  const r = await api('POST', '/api/auth/login', { email: 'nobody@iitx.ac.in', password: 'password123' });
  assert.equal(r.status, 401);
});

test('verification code locks after 5 wrong tries; resend gives a fresh chance', async () => {
  const email = 'lock@lockcol.edu';
  const s = await api('POST', '/api/auth/signup', { name: 'Lock', email, password: 'password123' });
  const wrong = s.data.devCode === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) {
    assert.equal((await api('POST', '/api/auth/verify', { email, code: wrong })).status, 400);
  }
  // even the correct code is refused once locked
  assert.equal((await api('POST', '/api/auth/verify', { email, code: s.data.devCode })).status, 429);

  const again = await api('POST', '/api/auth/resend', { email });
  assert.equal((await api('POST', '/api/auth/verify', { email, code: again.data.devCode })).status, 200);
});

test('deleting an account needs the password and removes everything', async () => {
  const a = await signup('Dee', 'dee@delcol.edu');
  const b = await signup('Eli', 'eli@delcol.edu');
  await api('PUT', '/api/profile', profile('woman', 'men', ['art']), a.token);
  await api('PUT', '/api/profile', profile('man', 'women', ['art']), b.token);
  await api('POST', '/api/swipes', { toId: b.id, action: 'like' }, a.token);
  const m = await api('POST', '/api/swipes', { toId: a.id, action: 'like' }, b.token);
  await api('POST', `/api/matches/${m.data.match.id}/messages`, { body: 'hi' }, a.token);

  // wrong password is a 403 (a 401 would log the client out)
  assert.equal((await api('DELETE', '/api/auth/me', { password: 'nope-nope' }, a.token)).status, 403);
  assert.equal((await api('DELETE', '/api/auth/me', { password: 'password123' }, a.token)).status, 200);

  // the account is gone, its token no longer works, and the other side lost the match
  assert.equal((await api('GET', '/api/auth/me', null, a.token)).status, 401);
  assert.equal((await api('POST', '/api/auth/login', { email: 'dee@delcol.edu', password: 'password123' })).status, 401);
  assert.equal((await api('GET', '/api/matches', null, b.token)).data.matches.length, 0);
});

test('chat opens with the latest 200 messages, then only new ones', async () => {
  const a = await signup('Fay', 'fay@chatcol.edu');
  const b = await signup('Gus', 'gus@chatcol.edu');
  await api('PUT', '/api/profile', profile('woman', 'men', []), a.token);
  await api('PUT', '/api/profile', profile('man', 'women', []), b.token);
  await api('POST', '/api/swipes', { toId: b.id, action: 'like' }, a.token);
  const matchId = (await api('POST', '/api/swipes', { toId: a.id, action: 'like' }, b.token)).data.match.id;

  for (let i = 1; i <= 205; i++) {
    await api('POST', `/api/matches/${matchId}/messages`, { body: `m${i}` }, a.token);
  }
  const first = await api('GET', `/api/matches/${matchId}/messages`, null, b.token);
  assert.equal(first.data.messages.length, 200);
  assert.equal(first.data.messages[0].body, 'm6');
  assert.equal(first.data.messages.at(-1).body, 'm205');

  const lastId = first.data.messages.at(-1).id;
  const next = await api('GET', `/api/matches/${matchId}/messages?after=${lastId}`, null, b.token);
  assert.equal(next.data.messages.length, 0);
});
