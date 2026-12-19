# Changelog

## 4.0
- Ready for Vercel: API entry (`api/index.js`), `vercel.json`, and a hosted database option (Turso).
- Database layer is now async with two backends: local file (default, used in Termux) and Turso.
  Choose Turso by setting `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
- Express 5. Deletes (account, unmatch, block) are explicit, so behaviour matches on every backend.
- `DEV_CODES=1` shows verification codes on screen in production (private demos only, until email is connected).
- New DEPLOY.md.

## 3.0
- Fixed: signup card could stay blank on some phones (animations no longer gate visible content).
- Fixed: last swipe in a deck could bring the same person back.
- Fixed: README said Node 18+; the app needs Node 22.5+ (built-in SQLite).
- Security: verification codes lock after 5 wrong tries; random per-install session secret in dev.
- New: delete account (Profile page), friendly crash screen instead of a blank page.
- Chat opens with the latest 200 messages; old databases upgrade automatically.

## 2.0
- Switched to Node's built-in SQLite (no native build). Fixed the signup screen swap.

## 1.0
- First version: signup, college-only discovery, matching, chat, block and report.
