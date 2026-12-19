# Deploying CampusMatch to Vercel (from a phone)

Vercel hosts the web app and the API. The data lives in **Turso** (a hosted SQLite database),
because Vercel functions cannot keep a database file. Your local Termux setup is unchanged and
still uses a local file.

You need three free accounts: **Turso**, **GitHub**, **Vercel**. Use your phone browser
(Chrome, "Desktop site" mode if a page looks cramped).

## Step 1: Create the database (Turso)

1. Go to https://turso.tech and sign up (the GitHub login is easiest).
2. Open the dashboard, create a **database** named `campusmatch` (any region near you).
3. Open the database page and copy its **URL**. It looks like `libsql://campusmatch-yourname.turso.io`.
4. Create a **token** for that database (database page > "Create token", read and write access)
   and copy it. Keep it secret. Treat it like a password.

You do **not** create tables. The app creates them itself on first start.

## Step 2: Put the code on GitHub

On github.com create an empty **private** repository named `campusmatch` (no README).

Then in Termux:

    pkg install -y git gh
    cd ~/campusmatch
    git init -b main
    git add .
    git commit -m "CampusMatch"
    gh auth login          # choose GitHub.com > HTTPS > "Login with a web browser", follow the code steps
    git remote add origin https://github.com/<your-username>/campusmatch.git
    git push -u origin main

(`.gitignore` already keeps `node_modules`, your local database and secrets out of the repo.)

## Step 3: Deploy on Vercel

1. Go to https://vercel.com, sign up with GitHub, tap **Add New > Project** and import `campusmatch`.
2. Leave the framework as **Other**. The build settings come from `vercel.json`.
3. Open **Environment Variables** and add these (all environments):

   | Name | Value |
   | --- | --- |
   | `TURSO_DATABASE_URL` | the `libsql://...` URL from step 1 |
   | `TURSO_AUTH_TOKEN` | the token from step 1 |
   | `JWT_SECRET` | a long random string. Make one in Termux with `openssl rand -hex 32` |
   | `DEV_CODES` | `1` (demo mode: verification codes appear on screen) |

4. Tap **Deploy**. When it finishes, open the link Vercel shows.

Check it works: `https://<your-project>.vercel.app/api/health` should show `{"ok":true}`,
and the home page should load. Then sign up, enter the code shown on screen, and fill the profile.

## Demo mode: read this before sharing the link

With `DEV_CODES=1` the verification code is shown on the screen, so **anyone can verify any email
address**. That defeats the "same college only" rule. Use it only with friends you trust while we
build the next steps. **Before real students use it, connect email** (next step) and remove
`DEV_CODES` in Vercel.

## Updating later

Push to GitHub and Vercel redeploys automatically:

    cd ~/campusmatch && git add . && git commit -m "update" && git push

## Troubleshooting

- **Build fails:** open the deployment in Vercel > "Build Logs" and send me the last lines.
- **"JWT_SECRET must be set in production":** add the variable and redeploy.
- **/api/health shows an error or 500:** check Vercel > project > Logs. The usual cause is a
  wrong `TURSO_DATABASE_URL` or `TURSO_AUTH_TOKEN`.
