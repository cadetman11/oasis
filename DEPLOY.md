# Deploy Oasis to Render — checklist for Lincoln

The website, phone app (PWA) and account server are one plain Node program: `server/server.js`.
No packages, no build step. `render.yaml` in the repo root tells Render how to run it.
Target address: **https://caravan-game.onrender.com** (checked 17 December 2026: free, answers 404).

## Before you start

- [ ] GitHub account `cadetman11` can open the repository `cadetman11/oasis`.
- [ ] Render account at <https://dashboard.render.com> (GitHub sign-in is fine).
- [ ] In Render: avatar (top right) → **Account Settings** → **GitHub** → **Connect account** → choose `cadetman11`.
  If `cadetman11/oasis` is not listed when you make the Blueprint, click **Configure account** and give Render access.

## Deploy with the Blueprint (about 5 minutes)

- [ ] Click **New +** → **Blueprint**.
- [ ] Choose the repository `cadetman11/oasis`.
- [ ] Render reads `render.yaml`. Check these values:
  - [ ] Service name: `caravan-game` (this gives `https://caravan-game.onrender.com`)
  - [ ] Runtime: Node, plan: **Free**
  - [ ] Start command: `node server/server.js`
  - [ ] `OASIS_DATA` = `/opt/render/project/src/server/data`
  - [ ] `OASIS_OWNER` = `lincoln`
- [ ] Click **Apply** and wait about 1 minute. The log should show `Oasis server on http://localhost:10000`.
- [ ] Open <https://caravan-game.onrender.com> and <https://caravan-game.onrender.com/app/>.

If Render says the name is taken, or the address is different: open the service → **Settings** → **Name** → type `caravan-game` → **Save**.

## First account becomes owner

- [ ] On the live site click **Sign in** → **Create account** and use the name **`lincoln`**.
- [ ] `render.yaml` sets `OASIS_OWNER=lincoln`, so this account is the owner and can use the Mac Admin app.
- [ ] If you use another name, change `OASIS_OWNER` in Render → service `caravan-game` → **Environment** to that name and redeploy. On a local server with no `OASIS_OWNER`, the first account registered becomes the owner.

## RENDER_API_KEY (only if you want me to deploy and check from this workspace)

- [ ] In Render: avatar → **Account Settings** → **API Keys** → **Create API Key** → copy it.
- [ ] In Freebuff: **Settings → Project settings → Secrets** → add a secret named `RENDER_API_KEY` and paste the key.
- [ ] Tell me it is saved. I will deploy the Blueprint, check the live pages and API, and report back.
- [ ] Do not paste the key in chat or put it in a file.

## Test the live site (tick each page)

- [ ] `https://caravan-game.onrender.com/` — website loads, camel logo, red/yellow theme, store cards show art.
- [ ] `https://caravan-game.onrender.com/app/` — phone app loads; install prompt works on a phone.
- [ ] `https://caravan-game.onrender.com/healthz` — shows `{"ok":true,"service":"oasis",...}`.
- [ ] `https://caravan-game.onrender.com/api/oasis/store` — returns the 20 store games plus Caravan titles.
- [ ] Website **Sign in → Create account** with `lincoln`; profile opens and shows the owner account.
- [ ] Website language picker: switch to **العربية** and **עברית**; layout flips right-to-left, no cut-off text.
- [ ] Website store: search `tux`, open SuperTuxKart, post a review, add it to the library.
- [ ] Phone app: sign in with the same account; library and review are there.
- [ ] Launcher: **Settings → Connection** shows `https://caravan-game.onrender.com`, click **Test** → **Connected**; sign in with the same account.
- [ ] Launcher **What's new** shows the 3.0.0 release notes.
- [ ] Optional: in the launcher **Settings → Connection**, enter `http://127.0.0.1:8787` with `node server/server.js` running on your computer, click **Test** → **Connected**, then **Save**.

## If something does not work

- **404 right after Apply:** wait 1 minute and reload; the first deploy is still running.
- **First visit takes 30–60 seconds:** normal on the free plan; Render sleeps after about 15 minutes idle and wakes on the next visit.
- **Sign-in says "No connection to the Oasis server":** the service is waking up; wait a minute and try again.
- **Account is not the owner:** the account name must match `OASIS_OWNER` (`lincoln`). Change it in Render → **Environment** and redeploy.
- **Launcher cannot sign in:** open the site in a browser first to wake the service, then click **Test** in Settings → Connection.

## Limits of the free plan

- The disk is temporary. Accounts, reviews and posts live in `server/data/oasis-db.json` and reset on each deploy and when the free service sleeps and wakes.
- For accounts that must last: use a paid instance, add a persistent disk at `/var/oasis-data`, and set `OASIS_DATA=/var/oasis-data` in **Environment**.
- The launcher default address stays `https://caravan-game.onrender.com`. Players can change it in **Settings → Connection** (launcher), the website account section, or the phone app Profile.

## Not done from this workspace

No Render login or `RENDER_API_KEY` was available here, so the Blueprint was not applied. Everything else is ready. Either save `RENDER_API_KEY` in Freebuff secrets as above, or click **Apply** yourself and send me the result.
