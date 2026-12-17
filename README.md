# Oasis by Caravan Games

Oasis is the game launcher and free store from Caravan Games. Caravan Games is the studio: **Road to Jerusalem** and **Age of Sail** sit at the top. The Oasis Store adds 20 free, open-source games. The launcher, website and phone app keep the original Caravan Games camel logo, and the website and phone app use the old Caravan Games red and yellow colours.

| Part | Folder | What it is |
|---|---|---|
| Launcher | `app/` | Electron app (Mac, Windows, Linux) with plain HTML/CSS/JS UI |
| Server | `server/server.js` | Plain Node account + store server, JSON database, no packages |
| Website + phone app | `site/`, `site/app/` | Public website and the installable Oasis PWA |
| Store catalogue | `store/` | `games.json`, art, real licence texts |
| Mac admin app | `admin/` | Electron app for downloads, accounts and uploads |
| Tests | `tests/` | `node tests/run-tests.js` (22 checks) and UI screenshot scripts |
| Builders | `build.py`, `src/installer.nsi`, `publish-update.py` | Installers and launcher updates |

## Download the launcher

Ready-made builds are on the [Oasis releases page](https://github.com/cadetman11/oasis/releases/tag/v3.0.0):

| Computer | File | Start |
|---|---|---|
| Mac (Apple chip) | [Oasis-Setup.dmg](https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Setup.dmg) | Open the file, drag Oasis by Caravan Games to Applications, open it. First time: System Settings, Privacy & Security, Open Anyway. |
| Windows 10 or 11, 64-bit | [Oasis-Setup.exe](https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Setup.exe) | Run it. If Windows warns you: More info, then Run anyway. No installer: [Oasis-Windows.zip](https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Windows.zip), run `Oasis.exe`. |
| Linux, 64-bit | [Oasis-Linux.zip](https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Linux.zip) | Unzip, run `./oasis` (or `sh install.sh` once for a menu entry). |

The builds are not signed with a paid developer certificate, so the computer warns once. The website and the account server are in the same project; `render.yaml` deploys them to Render.

## Look and fonts

The launcher, website and phone app share one look: warm espresso ink surfaces, Caravan gold for actions and highlights, and a lantern-red accent. The old Caravan Games camel logo is unchanged. Fonts are self-hosted (SIL Open Font License) in `app/ui/fonts/`, `site/fonts/` and `site/app/fonts/`: Fraunces for titles, IBM Plex Sans for text and IBM Plex Mono for numbers.

`STATUS.md` says what is done, what is partial and what was not run.

## Run the server on a Mac

Needs Node 18 or newer. No `npm install`.

```bash
cd oasis
node server/server.js
```

Open http://localhost:8787 for the website and http://localhost:8787/app/ for the phone app.
The first account registered becomes the owner (Lincoln). To fix the owner name, set `OASIS_OWNER=lincoln`.
Data is saved in `server/data/oasis-db.json` (change with `OASIS_DATA=/some/folder`).

## Run the launcher from source

```bash
cd app
npm install          # only needed to fetch Electron for development
npx electron .
```

To point the launcher at a local server: `OASIS_SERVER=http://127.0.0.1:8787 npx electron .`
By default it talks to `https://caravan-game.onrender.com`. Old accounts from the previous
Casino server can still sign in and are moved to an Oasis account.

## Build the installers (on a Mac)

```bash
python3 build.py mac     # dist/Oasis-Setup.dmg
python3 build.py win     # dist/Oasis-Windows.zip + Oasis-Setup.exe (needs NSIS)
python3 build.py linux   # dist/Oasis-Linux.zip + Oasis-Linux.tar.xz
```

`build.py` copies `store/` inside the packaged app, so the store works offline from the first start.
The Mac app is **Oasis by Caravan Games.app** (`games.caravan.oasis`). Existing Caravan Games data
(account, installed Road to Jerusalem copy, settings) is copied once at first start.

## Website and deployment

`server/server.js` serves the website, the PWA and the store art from the same service.
`render.yaml` describes a Render web service named `caravan-game` (`node server/server.js`,
no build step, reads `PORT`, health check `/`). It gives `https://caravan-game.onrender.com`.
The exact one-time Render steps are in [DEPLOY.md](DEPLOY.md).
On Render's free plan the file system is temporary, so the JSON database resets on deploys and
restarts. For accounts that must survive, attach a persistent disk and set `OASIS_DATA` to it.

On 17 December 2026 nothing used the name `caravan-game` on Render (`404`, `x-render-routing: no-server`).
The old static landing page is in `cadetman11/caravan-games-download/site`; the new site is in `site/`
and uses the same camel logo (`site/icon.png` is byte-for-byte the old `site/icon.png`).

## Admin app (owner only)

```bash
cd admin
npm install
npx electron .
```

Sign in with the owner account against the Oasis server. It shows accounts, downloads, reports,
and lets you add or remove uploads (launcher builds, store games).

## Store links

`store/games.json` has 20 games. 53 download links were checked against each project's official site
(macOS, Windows, Linux). 4 Linux entries point to Flathub (Wesnoth, Luanti, Hedgewars, BZFlag).
3 entries are clearly marked **pending** because no official build exists for that system:
Unknown Horizons (Linux), Pioneer (macOS), Speed Dreams (macOS). Each game has its real licence text
in `store/licenses/`, credits and a project link.

## Tests

```bash
node tests/run-tests.js
```

Covers the catalogue, all 11 language files, system language picking, old-data migration, downloads
(pause/resume, speed limit, cancel), Road to Jerusalem's incremental `site-manifest.json` sync,
installers, launcher updates and rollback, the library scan, and the whole Oasis server API.
UI screenshots: see `tests/ui/shoot.js` and `tests/ui/site-shot.js` (need Playwright + Chromium).

## Look and fonts (round 2)

The launcher uses a warm espresso, Caravan gold and lantern red palette with Fraunces (display),
IBM Plex Sans (UI) and IBM Plex Mono (numbers). All fonts are self-hosted (OFL) in `app/ui/fonts/`.
The sign-in panel has a hand-made SVG illustration (`app/ui/art/door-scene.svg`): a desert city at
dusk with three camels, a palm and a lantern.

Round 2 polish, after studying GOG Galaxy, Playnite, Heroic, Lutris, EA app, Ubisoft Connect,
Rockstar Launcher and Nintendo eShop:

- Store: search box with icon, result count, platform marks (M/W/L) on every card, clear empty state.
- Game page: cover hero first, one primary action, meta line (developer, licence, platform build),
  then tabs. About is a two-column layout: description and screenshots on the left, details, build
  and features panels on the right. Reviews start with a large score block.
- Library: smart collection chips with a filtered/total count.
- Downloads: summary bar (downloading, queued, paused, total speed) and coloured state edges.
- Friends: online ring on avatars. Profile: stat chips (games, unlocks, play time).
- Settings: two-column grid on wide windows, one column on small ones.
- Layout checked at 1024x700, 1280x820 and 1600x1000, in English, Arabic and Hebrew (RTL), and in
  Big picture mode with controller focus.

## Craft round (round 3)

- **Motion:** calm view and tab fade-in, card hover lift and press states, gold focus rings for
  keyboard and controller, toast confirmations (added to library, download started, log copied),
  animated progress bar while a download runs, loading skeletons for reviews and posts.
  All motion stops when the system asks for reduced motion.
- **Art:** five hand-made SVG illustrations for empty states in `app/ui/art/` (empty library,
  downloads, friends, reviews, search). Redrawn icon set in `app/ui/index.html` with new icons
  for achievements (trophy), clock, chat, copy, check, pause, refresh, plus and external link.
- **Big picture:** TV layout with a top tab bar and LB / RB shoulder hints, shoulder buttons change
  tabs (Q / E, Page Up / Page Down, gamepad LB / RB), arrow keys and the D-pad move focus by
  screen position, and the bottom bar shows controller hints. Focus survives the 1.5 second refresh.
- **Own-game pages:** Road to Jerusalem and Age of Sail now use a large banner hero with tagline,
  a single main action, version (from installed patch notes), play time, What's new and a
  two-column layout (story and updates | details and studio panel). Age of Sail is marked
  In development and offers the studio follow link. A screenshot gallery appears when a game
  has screenshots.
- **Checks:** 29 launcher screenshots at 1280x820, plus full runs at 1024x700 and 1600x1000.

## Craft round (round 4)

- **Website and phone app:** the website store now uses rich cards like the launcher: 16:9 art with
  a Free tag, icon, name, studio, two-line note, and platform marks (M / W / L / Web) that light up
  when a build is ready. Phone layout: one tidy top bar, single-column cards, no clipped text.
  The phone PWA fixes the Age of Sail icon, adds platform marks and a Free pill on the store, and
  bumps its offline cache to `oasis-pwa-v3`.
- **Admin Mac app:** new espresso ink, Caravan gold and lantern red design with self-hosted
  Fraunces, IBM Plex Sans and IBM Plex Mono (in `admin/ui/fonts/`) and the Caravan logo. Sidebar
  with Overview, Accounts, Downloads, Uploads and Reports. Overview has a quick row of five stat
  cards, download bars and latest uploads. Accounts: search, role filter and sort, clean table.
  Downloads: per-game table with macOS / Windows / Linux / Web counts, search and platform filter
  (also totals for the filtered view). Uploads: publish form, kind filter and search.
- **Launcher:** sidebar quick search across library and store (Ctrl / Cmd + K) with grouped results
  and an empty state. Library sort by name, play time, last played or size (the launcher now
  reports installed file size for sorting). Store tag chips filter the grid (checked in the test:
  20 games to 2 with the Racing tag). Home has a "Your games" strip for installed titles. Settings
  is split into clear sections: Account (with sign out), Downloads (speed limit), In-game overlay,
  Language, Controller and About. New text keys are translated in all 11 languages.
- **Translations and RTL:** Arabic and Hebrew audited on the most-used screens: no leftover
  English UI text. RTL for log text stays left-to-right; dialog buttons, inputs and headings line
  up right-to-left. Monégasque is marked "best effort" in the language list and in Settings, with
  a note when some text falls back to English.
- **Own-game pages:** checked `holy-land-game` (Road to Jerusalem) and `caravan-games-download`
  for real gameplay screenshots. The repo holds only icons, a UI banner and a minimap preview;
  there is no Age of Sail repository. No gallery was added; the pages keep the clean single banner.
- **Checks:** `node tests/run-tests.js` 22 passed, 0 failed. 40 launcher screenshots, 11 website
  and PWA screenshots at 1280 desktop and 390 phone widths, 7 Admin screenshots
  (`tests/ui/admin-shot.js`, mock bridge). No console errors in any run.
