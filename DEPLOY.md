# Deploy Oasis to Render (one time, about 5 minutes)

The website, the phone app (PWA) and the account server are one Node program: `server/server.js`.
It needs no packages and no build step. `render.yaml` in the repo root tells Render how to run it.

## What is ready

- `render.yaml`:
  - service name: `caravan-game` (Render gives it `https://caravan-game.onrender.com`)
  - runtime: Node, plan: Free
  - start command: `node server/server.js`
  - `OASIS_DATA=/opt/render/project/src/server/data`
  - `OASIS_OWNER=lincoln`
  - health check path: `/`
- `server/server.js` reads `PORT` from Render and listens on `0.0.0.0`.
- The same program serves the website at `/`, the PWA at `/app/`, store art at `/store/` and the API at `/api/oasis/`.
- Checked on 17 December 2026: `https://caravan-game.onrender.com` answers `404` with `x-render-routing: no-server`, so no old service uses that name now. A new service named `caravan-game` gets that address.

## Steps for Lincoln

1. Open <https://dashboard.render.com> and sign in (GitHub sign-in is fine).
2. If GitHub is not linked yet: click your avatar (top right) → **Account Settings** → **GitHub** → **Connect account** → choose `cadetman11`.
3. Click **New +** → **Blueprint**.
4. Choose the repository `cadetman11/oasis`. If it is not in the list, click **Configure account** and give Render access to it.
5. Render reads `render.yaml`. Check: name `caravan-game`, plan **Free**. Click **Apply**.
6. Wait for the first deploy (about 1 minute). The log should show `Oasis server on http://localhost:10000`.
7. Open <https://caravan-game.onrender.com> for the website and <https://caravan-game.onrender.com/app/> for the phone app.
8. Click **Sign in** → **Create account** and use the name `lincoln`. That account is the owner and can use the Mac admin app.
9. Optional: change settings in Render → service `caravan-game` → **Environment**.

If Render says the name `caravan-game` is taken, or the address is different: open the service → **Settings** → **Name** → type `caravan-game` → **Save**.

## If you prefer to make the service by hand

1. **New +** → **Web Service** → connect `cadetman11/oasis`.
2. Runtime: **Node**. Build command: leave empty. Start command: `node server/server.js`.
3. Instance type: **Free**.
4. Environment variables: `OASIS_DATA` = `/opt/render/project/src/server/data`, `OASIS_OWNER` = `lincoln`.
5. Click **Create Web Service**. Then **Settings** → **Name** → `caravan-game` → **Save**.

## Limits of the free plan

- The disk is temporary. Accounts, reviews and posts live in `server/data/oasis-db.json` and reset on each deploy and when the free service sleeps and wakes up again (Render sleeps after about 15 minutes with no visitors; the first visit then takes about 30 to 60 seconds).
- For accounts that must last: use a paid instance, add a persistent disk at `/var/oasis-data`, and set `OASIS_DATA=/var/oasis-data` in **Environment**.
- The launcher uses `https://caravan-game.onrender.com` by default.

## What was not done here

This workspace has no Render login and no Render API key, so the Blueprint was not applied. Everything else is ready. After you click **Apply**, send me the result and I can check the live site and the API from here.
