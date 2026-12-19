# CampusMatch 💘

A college-only matchmaking web app: students sign up with their **college email**, and can only see,
like and chat with people from the **same college**. Chat opens only on a mutual like.

**Stack:** React 18 + Vite + Framer Motion · Node + Express 5 · SQLite (local file via `node:sqlite`, or hosted Turso) · JWT auth

**Deploying:** see [DEPLOY.md](DEPLOY.md) (Vercel + Turso + GitHub, written for a phone).

## Quick start

Requires **Node 22.5 or newer** (the database is Node's built-in SQLite, so nothing needs compiling).

```bash
npm run install:all     # installs server + client dependencies
npm run seed            # optional: demo campus with 9 users (password: password123)

# development (two terminals)
npm run dev:server      # API on http://localhost:4000
npm run dev:client      # app on http://localhost:5173 (proxies /api to the server)

# production (single process)
npm run build           # builds client/dist
JWT_SECRET=$(openssl rand -hex 32) NODE_ENV=production npm start   # serves API + app on :4000
```

**Try the demo:** after `npm run seed`, log in as `aarav@demo.edu` / `password123`. Meera, Ishita and
Naina already like Aarav, so liking them back triggers the match animation.

In development (any run without `NODE_ENV=production`) no email is sent: the 6-digit verification code is
shown on screen. **Never expose a dev-mode server to the public internet**, because anyone could read the codes.

## How it works

| Concern | Approach |
| --- | --- |
| Same-college only | The college is derived from the email domain (`cs.iitb.ac.in` → `iitb.ac.in`). Gmail/Yahoo etc. are rejected. Discovery, swiping and chat are all scoped to that value server-side. |
| Verification | 6-digit code, hashed in the DB, 15 min expiry, locked after 5 wrong tries (resend for a new code). Accounts can't log in until verified. |
| Passwords / sessions | bcrypt hashes, 7-day JWT, rate-limited auth endpoints. |
| Matching | Mutual `like` creates a `match` in one transaction. Preferences must be compatible both ways. People with shared interests are shown first. |
| Safety | 18+ (self-declared), block, report (auto-blocks), blocked users are invisible to each other. |
| Privacy | "Delete account" on the Profile page permanently removes the profile, matches and chats. |
| Secrets | In dev a random session secret is generated once into `server/data/.jwt-secret`. In production `JWT_SECRET` is required. |
| Chat | REST + 3-second polling (simple and reliable; swap for WebSockets later if needed). |

## Structure

```
server/src
  index.js, app.js       entry + Express setup (helmet, cors, static client in prod)
  config.js, db.js       env config, SQLite schema
  middleware/            auth (JWT) and error handling
  routes/                auth, profile, discover (+swipes), matches (+chat), safety
  lib/college.js         email-domain -> college
  seed.js, test/         demo data, API integration tests (npm test)
client/src
  pages/                 Landing, Auth, Profile, Discover, Matches, Chat
  components/            Layout, SwipeCard, MatchModal, Seg, Avatar
  lib/                   api client, auth context, constants
  styles.css             design tokens, light/dark, responsive
```

## Before going live

- **Send real email.** Replace the `console.log` in `server/src/routes/auth.js` (`issueCode`) with an email provider (Resend, SES, SMTP).
- Set `JWT_SECRET` (the server refuses to start in production without it) and optionally `CLIENT_ORIGIN`.
- Put it behind HTTPS and persist `server/data/` (the SQLite file) on a volume.
- Add moderation tooling for the `reports` table, and a privacy policy / terms page.
- Profile photos are not included on purpose: the app uses avatars. Adding uploads means image moderation.
