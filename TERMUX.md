# Run on Android (Termux)

## First time

    pkg install -y nodejs
    unzip -o ~/downloads/CampusMatchV4.zip -d ~
    cd ~/campusmatch/server
    npm install
    npm run seed
    node src/index.js

Open http://localhost:4000 in Chrome. Demo login: aarav@demo.edu / password123

## Starting again later

    sh ~/campusmatch/start.sh

## Updating to a newer zip (keeps your users, matches and chats)

1. Stop the app: CTRL then C.
2. Unzip over the old files. The zip contains no data or node_modules, so nothing is lost:

       unzip -o ~/downloads/<new-zip-name>.zip -d ~
       cd ~/campusmatch/server && npm install

3. Start it again, then reload the page in Chrome. Old databases are upgraded automatically.

Your data lives in `~/campusmatch/server/data/` (back it up by copying that folder).
Needs Node 22.5+. If the app says Node is too old: `pkg upgrade nodejs`.
