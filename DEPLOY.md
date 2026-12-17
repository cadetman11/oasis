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

## Try it on your computer first (optional, 1 minute)

Needs Node 18 or newer.

```bash
cd oasis
node server/server.js
```

Open http://localhost:8787. The server prints `Oasis server on http://localhost:8787`. Stop it with Ctrl+C.

## Steps for Lincoln

1. Open <https://dashboard.render.com> and sign in (GitHub sign-in is fine).
2. If GitHub is not linked yet: click your avatar (top right) → **Account Settings** → **GitHub** → **Connect account** → choose `cadetman11`.
3. Click **New +** → **Blueprint**.
4. Choose the repository `cadetman11/oasis`. If it is not in the list, click **Configure account** and give Render access to it.
5. Render reads `render.yaml`. Check: name `caravan-game`, plan **Free**. Click **Apply**.
6. Wait for the first deploy (about 1 minute). The log should show `Oasis server on http://localhost:10000`.
7. Open <https://caravan-game.onrender.com> for the website and <https://caravan-game.onrender.com/app/> for the phone app.
8. Click **Sign in** → **Create account** and use the name `lincoln`. `render.yaml` sets `OASIS_OWNER=lincoln`, so that account is the owner and can use the Mac admin app. If you use another name, change `OASIS_OWNER` in `render.yaml` (or in Render → service `caravan-game` → **Environment**) to that name and redeploy.
9. Optional: change settings in Render → service `caravan-game` → **Environment**.

If Render says the name `caravan-game` is taken, or the address is different: open the service → **Settings** → **Name** → type `caravan-game` → **Save**.

## If you prefer to make the service by hand

1. **New +** → **Web Service** → connect `cadetman11/oasis`.
2. Runtime: **Node**. Build command: leave empty. Start command: `node server/server.js`.
3. Instance type: **Free**.
4. Environment variables: `OASIS_DATA` = `/opt/render/project/src/server/data`, `OASIS_OWNER` = `lincoln`.
5. Click **Create Web Service**. Then **Settings** → **Name** → `caravan-game` → **Save**.

## If something does not work

- **The page answers 404 right after Apply:** wait 1 minute and reload. The first deploy is still running.
- **The first visit takes 30 to 60 seconds:** normal on the free plan. Render sleeps the service after about 15 minutes with no visitors and wakes it on the next visit.
- **Sign-in says "No connection to the Oasis server":** the service is waking up. Wait a minute and try again.
- **The account I made is not the owner:** the account name must match `OASIS_OWNER` (default `lincoln`). Change the variable in Render → **Environment** and redeploy.
- **The launcher cannot sign in:** the launcher uses `https://caravan-game.onrender.com` by default. Check that the service is awake in the browser first.

## Limits of the free plan

- The disk is temporary. Accounts, reviews and posts live in `server/data/oasis-db.json` and reset on each deploy and when the free service sleeps and wakes up again.
- For accounts that must last: use a paid instance, add a persistent disk at `/var/oasis-data`, and set `OASIS_DATA=/var/oasis-data` in **Environment**.
- The launcher uses `https://caravan-game.onrender.com` by default.

## What was not done here

This workspace has no Render login and no `RENDER_API_KEY`, so the Blueprint was not applied. Everything else is ready. To let me deploy and check it from here: save `RENDER_API_KEY` in Freebuff under **Settings → Project settings → Secrets** and connect GitHub in Render. Or click **Apply** yourself and send me the result; I can then check the live site and the API.
