# Oasis by Caravan Games

Oasis is the game launcher and free store from Caravan Games, for Mac, Windows and Linux. Caravan Games is the studio, so Road to Jerusalem and Age of Sail sit at the top, with 20 free open-source games in the Oasis Store.

This repository holds the launcher (`app/`), the account and store server (`server/`), the website and phone app (`site/`), the Mac admin app (`admin/`), the store (`store/`) and the tests (`tests/`).

Download the whole project from the Releases page (Oasis-by-Caravan-Games.zip), unzip it, then follow `README.md` inside.

Quick start on a Mac:

```bash
node server/server.js          # website at http://localhost:8787 and phone app at /app/
cd app && npm install && npx electron .
python3 build.py mac           # makes dist/Oasis-Setup.dmg
node tests/run-tests.js        # 22 checks
```

See `STATUS.md` in the zip for what is done, partial, or not run yet.
