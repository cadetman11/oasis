# Oasis by Caravan Games

Oasis is the game launcher and free store from Caravan Games. Caravan Games is the studio: **Road to Jerusalem** and **Age of Sail** sit at the top. The Oasis Store adds 20 free, open-source games. The launcher, website and phone app keep the original Caravan Games camel logo, and the website and phone app use the old Caravan Games red and yellow colours.

| Part | Folder | What it is |
|---|---|---|
| Launcher | `app/` | Electron app (Mac, Windows, Linux) with plain HTML/CSS/JS UI |
| Server | `server/server.js` | Plain Node account + store server, JSON database, no packages |
| Website + phone app | `site/`, `site/app/` | Public website and the installable Oasis PWA |
| Store catalogue | `store/` | `games.json`, art, real licence texts |
| Mac admin app | `admin/` | Electron app for downloads, accounts and uploads |
| Tests | `tests/` | `node tests/run-tests.js` (43 checks) and UI screenshot scripts |
| Builders | `build.py`, `src/installer.nsi`, `publish-update.py` | Installers and launcher updates |

## Quick start

Run these from the project folder. Node 18 or newer is enough for the server and tests; no `npm install` is needed for them.

| I want to... | Command | Then open |
|---|---|---|
| Run the server, website and phone app | `node server/server.js` | http://localhost:8787 and http://localhost:8787/app/ |
| Run the launcher from source | `cd app && npm install && npx electron .` | Sign in or make an account |
| Run the owner Admin app | `cd admin && npm install && npx electron .` | Sign in with the owner account |
| Run the tests | `node tests/run-tests.js` | See the pass/fail list |
| Deploy the server + website | Push to `main` or follow [DEPLOY.md](DEPLOY.md) for Render | See "Website and deployment" below |

Details for each step are below. On a local server, the first account becomes the owner unless `OASIS_OWNER` names one.
**New here?** Open [WHAT_TO_TRY.md](WHAT_TO_TRY.md) for the first ten things to click, what needs real hardware, and the one thing waiting on Lincoln (Render deploy).

## Download the launcher

Ready-made builds are on the [Oasis releases page](https://github.com/cadetman11/oasis/releases/tag/v3.0.0):

| Computer | File | Start |
|---|---|---|
| Mac (Apple chip) | [Oasis-Setup.dmg](https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Setup.dmg) | Open the file, drag Oasis by Caravan Games to Applications, open it. First time: System Settings, Privacy & Security, Open Anyway. |
| Windows 10 or 11, 64-bit | [Oasis-Setup.exe](https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Setup.exe) | Run it. If Windows warns you: More info, then Run anyway. No installer: [Oasis-Windows.zip](https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Windows.zip), run `Oasis.exe`. |
| Linux, 64-bit | [Oasis-Linux.zip](https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Linux.zip) | Unzip, run `./oasis` (or `sh install.sh` once for a menu entry). |

The builds are not signed with a paid developer certificate, so the computer warns once. The website and the account server are in the same project; `render.yaml` deploys them to Render.

## Look and fonts

The launcher and the Admin app use warm espresso ink surfaces, Caravan gold for actions and highlights, and a lantern-red accent. The website and the phone app keep the old Caravan Games red and yellow colours. The old Caravan Games camel logo is unchanged everywhere. Fonts are self-hosted (SIL Open Font License) in `app/ui/fonts/`, `admin/ui/fonts/`, `site/fonts/` and `site/app/fonts/`: Fraunces for titles, IBM Plex Sans for text and IBM Plex Mono for numbers.

`STATUS.md` says what is done, what is partial and what was not run.

## Run the server on your computer

Needs Node 18 or newer. No `npm install`.

```bash
cd oasis              # the folder you downloaded or cloned
node server/server.js
```

Open http://localhost:8787 for the website and http://localhost:8787/app/ for the phone app.
The server prints `Oasis server on http://localhost:8787` when it is ready. Stop it with Ctrl+C.

Owner account: `render.yaml` sets `OASIS_OWNER=lincoln`, so the account named `lincoln` is the owner.
If `OASIS_OWNER` is not set, the first account registered becomes the owner.
Data is saved in `server/data/oasis-db.json` (change with `OASIS_DATA=/some/folder`).

## Run the launcher from source

Needs Node 18 or newer.

```bash
cd app
npm install          # downloads Electron for development (once)
npx electron .
```

The sign-in window opens. Make an account with a name and a password of 8 or more characters.
To point the launcher at a local server, use **Settings → Connection** (or **Server settings** on the first-run door): enter `http://127.0.0.1:8787`, click **Test** (`Connected`), then **Save**. You can also start with `OASIS_SERVER=http://127.0.0.1:8787 npx electron .`. The default address stays `https://caravan-game.onrender.com`; the website account section and phone app Profile have the same Connection card. Old accounts from the previous Casino server can still sign in and are moved to an Oasis account.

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
The old launch-download page in `cadetman11/caravan-games-download/site` now says Oasis by Caravan Games
and points to the Oasis release downloads. The new site is in `site/` and uses the same camel logo
(`site/icon.png` is byte-for-byte the old `site/icon.png`).

## Admin app (owner only)

```bash
cd admin
npm install
npx electron .
```

Sign in with the owner account against the Oasis server. It shows accounts, downloads, reports,
and lets you add or remove uploads (launcher builds, store games). Screenshots: `tests/ui/admin-shot.js`.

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

Covers the catalogue, all 11 language files (same keys, same placeholders, every key the launcher
uses), system language picking, old-data migration, downloads (pause/resume, speed limit, cancel),
Road to Jerusalem's incremental `site-manifest.json` sync, installers, launcher updates and rollback,
the library scan, and the Oasis server API: hashed passwords, sessions, sign-in rate limiting,
reports (one per person, three different players hide an item), owner-only admin endpoints, draft
uploads, and static path safety (dot-dot, hidden files, null bytes, symlinks).

UI checks (need Playwright + Chromium):

- `node tests/ui/shoot.js <playwright> <out-dir>`: launcher screenshots, including edge cases
  (long names, failed download, many scan results, wrong password, server unreachable, small and
  large windows) and keyboard checks.
- `node tests/ui/lang-check.js <playwright> [out-dir]`: all 11 languages on sign-in, Home, game page,
  Store, store detail and Settings; fails on cut-off text, overflow or raw keys.
- `node tests/ui/site-shot.js <base> <out-dir>`: website and phone app screenshots.
- `node tests/ui/site-lang-check.js <base> [out-dir]`: all 11 languages on website, phone site and phone app.
- `node tests/ui/site-auth-check.js <base>`: website and phone app accounts against a running server.
- `node tests/ui/server-address-check.js <playwright> [out-dir]`: starts two real servers and checks the Connection card on the website and phone app: current server, Test (connected, wrong address, offline, public site not deployed), Save, reload, Use default.
- `node tests/ui/pwa-install-check.js [base] [playwright]`: checks the phone app installability in Chromium (service worker, no installability errors, manifest, 192/512/maskable icons), the website share preview and manifest, the 404 page and the `/app/` redirect.
- `node tests/ui/site-sweep.js <base> <out-dir> <playwright>`: website and phone app Connection card in English, Arabic and Hebrew at 1280, 940 and 390 widths; fails on overflow, clipped text, raw keys, page errors or wrong-language notes.
- `node tests/ui/site-round10-check.js <base> [out-dir]`: real-server profile, friends, reviews, discussion, reports, owner-only admin, Arabic/Hebrew store, phone sign-in and offline errors.
- `node tests/ui/e2e-journey.js [out-dir]`: starts a fresh real server with a clean data folder and runs the whole new-player journey: website register, store search, game page, review post/edit, helpful from a second player, discussion post/report/hide, library add, friend search/add, avatar upload, Arabic and back, then phone app sign-in with the same account.
- `node tests/ui/launcher-e2e.js [out-dir]`: launcher side against a fresh real server (sign in, library sync, review edit/helpful, discussion post/reply/hide, Arabic and back), the real GitHub release check, and a real Teeworlds download with size and zip check; also prints server timings.
- `node tests/ui/admin-shot.js <out-dir>`: Admin app with a mock bridge.
- `node tests/ui/final-shots.js [out-dir] [path-to-playwright]`: clean final launcher set (Home, Store, game page, Caravan game page, Library, Downloads, Settings) at 1280x820, 940x620 and 1920x1080 in English, Arabic and Hebrew (63 images).

The UI scripts need Playwright and Chromium. In this workspace they use `/tmp/tools/node_modules/playwright`.

## Round 2 polish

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

## Quality round (round 5)

- **Plain errors:** every launcher error is a plain sentence. Raw system text is replaced by a clear
  message in install, rollback, scan, update, play, Flatpak and download errors. A failed view shows a
  plain message with a Try again button instead of a blank screen. If the launcher cannot read its
  state at start, the sign-in door shows a plain message.
- **Offline sign-in:** the saved account key only works offline with an empty password (biometric
  sign-in). A typed password is always checked by the server.
- **Edge cases checked:** long game names and descriptions, no games installed, paused and resumed
  downloads, failed download with Retry, rollback, scan with 12 results, signed out, wrong password,
  server unreachable, 940x620 and 1920x1080 windows.
- **Keyboard and controller:** tiles open with Enter or Space and have a button role; screenshots are
  buttons; Escape closes dialogs; focus moves to the new view after opening a game or store page and
  returns after Back; big-picture keys and the B button close the open dialog first; controller hints
  match the real buttons (D-pad / left stick, A, B, LB / RB).
- **Languages:** `tests/ui/lang-check.js` checks all 11 languages on sign-in, Home, game page, Store,
  store detail and Settings for cut-off text, overflow and raw keys: 0 problems. Long text wraps
  anywhere; buttons and badges stay inside their panels.
- **Server:** sign-in and registration rate limiting (10 wrong sign-ins per name and address in
  10 minutes, reset on success), timing-safe key compare, password length cap, safe password check,
  expired session pruning, reports keyed one per person (three different players hide an item; the
  author and owner do not count), static server blocks null bytes, backslashes, hidden files and
  symlink escapes, licence paths checked, stream error handler, non-object JSON bodies ignored.
- **Stale text:** old launch-download page and README in `cadetman11/caravan-games-download` now say
  Oasis by Caravan Games and link to the Oasis release files; About link points to
  `github.com/cadetman11/oasis`; old changelog title marked "(now Oasis)"; README and DEPLOY.md
  rewritten for a first-time user.
- **Checks:** `node tests/run-tests.js` 28 passed, 0 failed; 51 launcher screenshots (incl. edge
  cases and keyboard checks), 11-language check with 0 problems, no console errors.

## First hour round (round 6)

- **First run:** a 4-step welcome flow opens on the first launch: choose language, sign in or
  continue offline, scan this computer, done. Skip works on every step and Escape skips. Settings
  keep `welcomeDone` and `guest`, so the flow appears once.
- **Guest mode:** "Continue offline" opens Oasis without an account. Library, store, downloads,
  overlay, scan and play work; Friends and Profile show a sign-in card; Settings shows a Guest card
  with a Sign in button. Signing in clears guest mode.
- **Home on a fresh account:** flagship Caravan titles, a "Start here" panel (scan or store) when no
  game is installed, store picks spread across the catalogue, saved views with counts, "What's new"
  from the changelog, and "Your games" when games exist.
- **Smart collections:** `app/ui/collections.js` groups by tag, play time (60 minutes or more),
  controller support, handheld/Deck, installed status and source. Library chips show counts. Saved
  views on Home: Installed here, Controller ready, Most played, then each saved collection.
- **Overlay (`app/overlay.js`, `app/ui/overlay.*`):** fixed the state merge so achievements and chat
  reach the window; notepad now loads saved text; browser has Back, Forward, Reload, a plain load
  error line and opens on the Oasis GitHub page; friends list and chat refresh; FPS panel says it
  measures the overlay window; state sends on show; close hides; shortcut failure is reported in
  Settings; window centers in safe mode. What it cannot do: draw inside a game window, show over
  exclusive fullscreen, or read the game's frame rate (needs native code per system).
- **Incremental updates:** test proves a v1 to v2 site update downloads only the 2 changed files,
  reuses 2 unchanged files, removes the deleted file, `snapshot`/`damaged` catch a changed and a
  missing file, and `app/game-backup.js` restores the v1 folder and meta on rollback.
- **Downloads:** queue position badges, Pause all, Resume all, Clear finished (disabled when
  nothing is finished), speed limit measured in the test (32 KB at 32 KB/s took about a second).
- **Checks:** `node tests/run-tests.js` 31 passed, 0 failed; 69 launcher screenshots
  (`tests/ui/shoot.js`), 6 overlay screenshots (`tests/ui/overlay-shot.js`), 11-language check with
  0 problems, no console errors. Not run: Electron window and real overlay over a game (no display
  in the build machine), installers on real Windows/Mac, physical controller.

## Look and feel round (round 7)

- **Cover art:** every store game (20) has a hand-drawn SVG cover (600x800) and a wide banner
  (1280x720) in `store/art/<slug>/cover.svg` and `banner.svg`, in that game's own colours and
  motif. Road to Jerusalem and Age of Sail get matching covers in `app/ui/art/covers/` and keep
  their Caravan bans. `tools/make-cover-art.js` redraws all 42 files. No bitmaps, no borrowed logos.
  `store/games.json` lists `cover` and `banner`; the catalogue, server store API and launcher use
  them.
- **Store shopfront:** featured hero carousel (5 picks, Prev / Next / dots, changes every 8 s) and
  shelves: Free and open source, Racing, Strategy, Space, Flying, Arcade and party, each with
  See all, then a grid of portrait cover cards. Tag chips and search still filter the full grid.
- **Home:** Caravan hero, "Start here" when nothing is installed, Your games, Jump back in, Saved
  views, What's new, then store picks as wide banner cards. It reads as a library page, not a shop.
- **Game page:** first screen has the wide banner, cover thumb, title, studio, badges, one big
  Play or Install button, platform marks, score badge (loaded from reviews) and play time, at
  normal and small windows.
- **Library:** Grid / List toggle (saved in localStorage), portrait covers in the grid, cover
  thumbs in the list, paged rendering (48 at a time) with a Show more button. A 200-game mock
  library renders first page in about 10 ms and stays readable.
- **Screenshots:** 86 shots (`tests/ui/shoot.js`) at 1280x820, 940x620 and 1920x1080. First pass
  showed three weak things: tiles too wide (2-4 per row), external games with no cover sitting in
  tall empty art boxes, and "IN DEVELOPMENT" breaking in narrow tiles. Fixed with tighter grids
  (`.libgrid` 150px, `.grid` 180px), a matching portrait icon fallback and a no-wrap badge.
- **Checks:** `node tests/run-tests.js` 32 passed, 0 failed; `tests/ui/lang-check.js` 11 languages
  0 problems; shoot 86 shots, no console errors. Not run: Electron window, installers on real
  Windows/Mac, physical controller.

## Round 8: art on the website and phone app, storage, updates, achievements (round 8)

- **Website and phone app art:** the website store cards, the website featured store banner and
  the store dialog now use each game's cover and wide banner (`coverUrl`, `bannerUrl`) from the
  store API. Caravan pages keep their own banners (`site/art/jerusalem.svg`, `age-of-sail.svg`);
  their new covers live in `site/art/covers/` (written by `tools/make-cover-art.js`). The phone
  app store is a 2-column cover grid with a featured banner, library rows and details use covers,
  and Caravan titles keep their banners. PWA cache bumped to `oasis-pwa-v4`.
- **Cover depth:** `tools/make-cover-art.js` adds soft light from one side, a haze band, a floor
  shadow gradient, soft mist, a glow behind the emblem and a drop shadow on the emblem
  (`feDropShadow`) to every cover and banner. Contact sheets `/tmp/covers8.png` and
  `/tmp/banners8.png` checked.
- **Storage view:** new Storage page shows disk use per installed game and in total, measured by
  walking each game folder, with Browse files and Uninstall buttons. Flatpak games and games
  installed by their own installer say so and are not counted. Installed games remember their
  folder (`dir` in `storelib.json` / `library.json`).
- **Install folder:** Settings and Storage show the install folder. Change folder uses the
  native folder dialog (`chooseInstallDir`), checks that the folder can be written to, and saves
  `installDir`. New installs go there; existing games stay in their folders. Use default folder
  clears it. Works on Mac, Windows and Linux through Electron's dialog.
- **Updates page:** lists installed store games whose download label differs from the installed
  label, and web games whose `site-manifest.json` version is newer (compared with
  `updates.newer`). Update button starts the download. Games from other stores are not checked
  and the page says so.
- **Achievements and screenshots:** game pages and store detail pages show a screenshot gallery
  with real screenshots, or "This game has no screenshots yet." when there are none. The
  achievements panel shows play-time progress bars and unlocked state for Caravan titles and
  Oasis games; external and upcoming games say they have no achievements yet.
- **Text on art:** stronger hero shade, text shadows, a direction-aware shopfront shade for
  Arabic and Hebrew, and `unicode-bidi: plaintext` on game names so "0 A.D." reads correctly in
  right-to-left pages. Website phone store uses two cover columns and hides the redundant
  "Open details" label.
- **i18n:** 33 new keys x 11 languages (359 keys each).
- **Checks:** `node tests/run-tests.js` 34 passed, 0 failed (new tests cover art depth, website
  and phone app art wiring, JS syntax, storage/install folder/updates actions); shoot 99 shots
  with no errors; lang-check 11 languages 0 problems; website and phone app screenshots via
  `tests/ui/site-shot.js` with no errors. Not run: Electron window, native folder dialog on a
  real desktop, installers on real Windows/Mac, physical controller, Render deploy.

## Round 9: 11 languages on the website and phone app, shared accounts, launcher self-update, achievement hook (round 9)

- **Website and phone app languages:** `site/i18n/` holds 11 files (`en pt ar he es ru zh ja it mc de`), 213
  keys each, with the same list and picker as the launcher. Keys that also exist in the launcher use
  the same text (`tests/run-tests.js` checks key and placeholder parity and shared English values).
  Arabic and Hebrew switch the page to `dir="rtl"` with mirrored layout rules. The choice is saved
  on the device (`localStorage`) and in the account (`language` profile field); a new device with
  no saved language takes the account language after sign-in. All website and PWA text goes through
  `t()`. Game names, descriptions, tags and licences stay in English from the store data.
- **Shared accounts:** the website and phone app sign in and register against the same server as
  the launcher. Sessions stay after a reload. The new `POST /api/oasis/library` (`add`, `remove`,
  `set`) stores the game list on the account; the website profile shows the library with Remove,
  and reviews show the signed-in player name and "(you)" on your own review. Sign out ends the
  server session and clears the local session.
- **Launcher self-update:** `app/updates.js` reads `releases/latest` from GitHub, compares the tag
  with the installed version, picks the file for the system (`Oasis-Setup.exe`, `Oasis-Setup.dmg`,
  `Oasis-Linux.zip`), and downloads it with progress, size check and SHA-256 check against the
  release asset digest. Settings shows "Update available", the download size, What's new with the
  real GitHub release notes (verbatim, or "no notes" text), Download / Open file, and the verified
  hash. Version 3.0.0 is the newest release today, so the real app shows no update until a newer
  release is published; the flow is covered by unit tests and UI mocks only.
- **Achievement hook:** `docs/achievements-hook.md` documents the local HTTP hook (`127.0.0.1`,
  random secret path, env `OASIS_ACHIEVEMENT_URL` and `OASIS_GAME_ID` passed to games), the JSON
  report format, limits, dedupe, and what cannot use it (Steam/GOG, web, Flatpak sandbox).
  The launcher counts its own truthful milestones per game: first launch (`1/1`), first hour
  (`60 min`), first week (`7` different days, with percent). Game pages show "Counted by Oasis"
  and "Reported by the game" groups; progress bars stay.
- **Text and layout fixes from the language checks:** long game and developer names stay inside
  cards, PWA bottom tabs shrink and wrap instead of widening the page, the PWA close button sits
  above the banner, English game data keeps punctuation in RTL pages (`unicode-bidi: plaintext`),
  and the release note shows the version number.
- **i18n (launcher):** 26 new keys x 11 languages (385 keys each). Site/PWA: 213 keys x 11.
- **Checks:** `node tests/run-tests.js` 38 passed, 0 failed; launcher `shoot.js` 103 shots, no
  errors; launcher `lang-check.js` 11 languages, 0 problems; `site-lang-check.js` 11 languages on
  website, phone site and phone app, 0 problems, no page errors; `site-auth-check.js` 0 problems
  (register, reload, library, review, language, PWA sign-in, RTL Hebrew, sign-out); `site-shot.js`
  no errors. Not run: Electron window and the live download of a newer release, native folder
  dialog, installers on real Windows/Mac, physical controller, Render deploy.

## Round 10: store text in 11 languages, localized errors, real-server social checks, website account pages (round 10)

- **Store text in 11 languages:** `store/i18n/` holds 11 files (`en pt ar he es ru zh ja it mc de`)
  with 82 tags and 23 games (20 Oasis Store games plus Caravan's `jerusalem`, `age-of-sail` and
  `casino`). Game names and studio names stay as they are. `server/server.js` localizes
  `shortDescription`, `description` (Caravan titles), and `tags` in `/api/oasis/store` from
  `X-Oasis-Lang` or `?lang=`, with English fallback, and returns a `caravan` list. The launcher
  catalogue (`app/catalog.js`) translates store games and built-in Caravan titles in the launcher
  language; store shelves match on the original English tag keys (`tagKeys`) so shelves still work
  in Arabic and Hebrew. The website and phone app reload the store when the language changes; the
  phone app shows a Caravan Games shelf and localized Caravan game pages.
- **Server errors in the player's language:** `server/i18n/` holds 44 error keys x 11 languages.
  `fail(res, status, code)` returns `{ ok: false, code, error }` with the localized text from
  `X-Oasis-Lang` or `?lang=`, English fallback. The launcher, website and phone app send
  `X-Oasis-Lang`; offline errors use `error.offline` (launcher) and `error.network` (site/PWA).
  Checked: wrong password (Arabic), taken name (Arabic and Hebrew), rate limit (Russian and
  English fallback), offline (website and phone app in Arabic).
- **Reviews and discussion on the real server:** reviews can be edited (same review, `edited`
  flag), marked helpful (toggle, count, `helped`), deleted by author or owner, and listed in
  `GET /api/oasis/me/reviews`. Reports hide a review or post after 3 different players; authors
  and the owner still see hidden items. Owner-only admin actions stay owner-only (studio stats,
  uploads, hiding any post). The website game dialog now has a discussion form with reply, report
  and hide; the launcher has helpful/edit/delete review buttons; the phone app has helpful, edit
  and delete.
- **Website account pages:** profile grid with avatar upload, bio, library, friends (search, add,
  remove) and my reviews (edit, delete), matching the launcher's espresso/gold look. Sign-in and
  profile work at phone width with no sideways scroll. Screenshots: `site-profile-desktop.png`,
  `site-profile-phone.png`, `site-store-ar.png`, `site-store-he.png`, `site-game-ar.png`,
  `pwa-store-he.png`, `pwa-game-ar.png`, `site-offline-ar.png`.
- **Visual compare fixes:** `dir="auto"` on game descriptions in launcher, website and phone app
  so English long text reads correctly inside Arabic/Hebrew pages; removed the duplicate
  "Downloads" heading in launcher Settings; styled the website profile picture picker and added
  scroll offset so the profile header is not hidden under the sticky header.
- **i18n:** launcher 396 keys x 11 (new error/review keys), site 239 keys x 11 (new review,
  friends, discussion keys; shared keys equal launcher text).
- **Checks:** `node tests/run-tests.js` 41 passed, 0 failed; launcher `shoot.js` 103 shots, no
  errors; launcher `lang-check.js` 11 languages, 0 problems (includes Arabic/Hebrew store text,
  Caravan description and tag search); `site-lang-check.js` 11 languages, 0 problems;
  `site-auth-check.js` 0 problems; `site-round10-check.js` 0 problems, no page errors (real
  server: profile, avatar, library, friends, reviews, discussion, reports, owner-only admin,
  Arabic/Hebrew store and tag search, phone sign-in, offline errors); `site-shot.js` no errors.
  Not run: Electron window, native folder dialog, real installers on Windows/Mac, physical
  controller, Render deploy, live newer-release download.


## Round 11: long descriptions in 11 languages, phone discussion, morning docs and final screenshots (round 11)

- **Long descriptions:** all 20 Oasis Store games now have a translated long `description` in all
  11 languages in `store/i18n/`. Caravan's three titles already had translated long descriptions.
  English mirrors `store/games.json` and stays the fallback. Game names and studio names stay in
  Latin script. The server, launcher catalogue, website and phone app show the translated long
  text; the tests check every language and the server/catalogue fallback.
- **Brand words in Arabic and Hebrew:** multi-word Latin names (`Caravan Games`, `Road to
  Jerusalem`, `Age of Sail`, `0 A.D.`, `SuperTuxKart`, and others) use a no-break space in the
  Arabic and Hebrew store text and UI strings, so the names stay on one line. English stays the
  fallback.
- **Phone app discussion:** the phone app game page now has the same discussion composer as the
  website: post, reply, report, and hide for the author or owner. The PWA cache is `oasis-pwa-v7`.
  `tests/ui/site-round10-check.js` posts, replies and reports from the phone app against the real
  server.
- **Morning docs:** `README.md` has a Quick start table at the top (server, launcher, admin app,
  tests, deploy) and updated test commands. `STATUS.md` is now a short status page: what works,
  what needs real hardware, and what is not built or limited (overlay limits, Render deploy,
  signing, translations needing a native-speaker read).
- **Final screenshots:** `tests/ui/final-shots.js` writes 63 launcher images: Home, Store, store
  game page, Caravan game page, Library, Downloads and Settings at three sizes (1280x820,
  940x620, 1920x1080) in English, Arabic and Hebrew. Website and phone app screenshots are in
  `site-shot.js` and `site-round10-check.js` output.
- **Checks:** `node tests/run-tests.js` 41 passed, 0 failed; launcher `shoot.js` 103 shots, no
  errors; launcher `lang-check.js` 11 languages, 0 problems; `final-shots.js` 63 images, no page
  errors; `site-lang-check.js` 11 languages, 0 problems; `site-auth-check.js` 0 problems;
  `site-round10-check.js` 0 problems, no page errors; `site-shot.js` no errors. Not run: Electron
  window, native folder dialog, real installers on Windows/Mac, physical controller, Render
  deploy, live newer-release download, real phone.


## Round 12: full real-server journey, launcher checks, fresh-eyes fixes and speed (round 12)

- **New-player journey on a fresh server:** `tests/ui/e2e-journey.js` starts `server/server.js` with a new data folder and drives the real website and phone app with Playwright: register a new account, search the store, open SuperTuxKart, post a review, edit it, have a second player mark it helpful, start a discussion, report the post (hidden after three different players; the author still sees it), add the game to the library, search and add a friend, upload an avatar and save a bio, switch to Arabic and back to English, then sign in on the phone app and see the same library, review, discussion, bio and avatar. All 39 checks pass with no page errors.
- **Launcher side on the real server:** `tests/ui/launcher-e2e.js` registers and signs in, adds and syncs the library, writes and edits a review, marks it helpful from a second account, posts and replies in a discussion, hides its own post, changes the language to Arabic and back (server store list and launcher catalogue), and checks the real GitHub release. All checks pass.
- **Self-update bug fixed:** against the real GitHub API, `app/updates.js` dropped every release file because GitHub puts the API address in `url` and the real file link in `browser_download_url`. `releaseInfo` now keeps the allowed download link (and still accepts the local test address). The real `v3.0.0` release now shows all five files with sizes and SHA-256; Linux, Windows and Mac files answer with the right size. A regression check is in `tests/run-tests.js`.
- **Real store download:** the launcher `Downloads` class downloaded the verified Teeworlds Windows zip from GitHub (10,255,484 bytes in 502 ms, SHA-256 `83cd7588…`); the size matched the server, the saved download record is `done`, and Python `zipfile` found 665 files and no bad file.
- **Fresh-eyes fixes (English, Arabic, Hebrew):** removed dead `caravan-game.onrender.com` links from the first-run door, game pages and Settings (the address returns 404 until Render is deployed); the door now shows a plain note, and studio links point to the live GitHub repository. The phone app header now stays on one row on a 390 px phone (the Sign in button no longer wraps), and bottom tab labels no longer split Arabic words. PWA cache is `oasis-pwa-v8`. The default launcher server address is still `caravan-game.onrender.com`; use `OASIS_SERVER` or deploy it first.
- **Speed on this small machine:** launcher page boot to door 112 ms, sign-in to Home 146 ms, store list 12 ms (20 games), store search `tux` 3 ms, 200-game library first render 9 ms (48 tiles shown, Show more 152 left). Fresh server start 129–160 ms; `/healthz` 0.7 ms, store list 4–5 ms (English) and 3.5–3.9 ms (Arabic), reviews 0.8–1 ms, posts 0.6–0.95 ms, `/api/oasis/me` 0.4–0.6 ms on average.
- **Checks:** `node tests/run-tests.js` 41 passed, 0 failed; launcher `shoot.js` 103 shots, no errors; `lang-check.js` 11 languages, 0 problems; `final-shots.js` 63 images, no errors; `site-lang-check.js` 11 languages, 0 problems; `site-auth-check.js` 0 problems; `site-round10-check.js` 0 problems; `site-shot.js` no errors; `e2e-journey.js` 0 problems; `launcher-e2e.js` 0 problems. Not run: Electron window, native folder dialog, real installers on Windows/Mac, physical controller, Render deploy, live newer-release download, real phone.


## Round 13: server address in the UI, real release notes, DEPLOY checklist and bug sweep (round 13)

- **Connection settings in the launcher:** Settings has a new **Connection** section, and the first-run door has a **Server settings** button. Both show the current Oasis server (Default or Custom), a server address field, **Test**, **Save** and **Use default**. Test asks `/healthz` and says clearly: connected, wrong address, offline, or that the public site is not deployed yet. The default address is still `https://caravan-game.onrender.com`. The address logic is in `app/server-address.js` and is covered by unit tests and UI shots.
- **Website and phone app Connection card:** the website account section and phone app Profile show the current server and have the same Test / Save / Use default controls. A custom server is saved in `localStorage` as `oasis.server`; API calls and store art then use that address. Saving a different server signs the player out locally so they sign in on the new server. The CSP in both HTML files allows `http:` and `https:` so a server on the player's computer works. The PWA cache is `oasis-pwa-v9`.
- **Real release notes:** GitHub release `v3.0.0` now has readable notes with What is new in 3.0.0, Features, Fixes, Known limits and the download table (no invented version). `app/changelog.json` matches, so the launcher What's new window is useful.
- **Short DEPLOY.md for Lincoln:** checklist for the Render Blueprint (`caravan-game`, Free plan, `OASIS_DATA`, `OASIS_OWNER=lincoln`, first account `lincoln` becomes owner), GitHub connection, the optional `RENDER_API_KEY` in Freebuff secrets, live-site page checklist, failure notes and free-plan storage limits.
- **Bug sweep:** launcher in English, Arabic and Hebrew at 1280x820, 940x620 and 1920x1080 (63 final shots), plus door dialog and Settings Connection shots at 1280 and 940 (115 `shoot.js` shots). Website and phone app Connection card in English, Arabic and Hebrew at 1280, 940 and 390 widths (`tests/ui/site-sweep.js`, 0 problems). Fixed a leftover status note in the old language when the website language changes, and cleared the door dialog body on close so the page never has two `#setServer` fields.
- **Checks:** `node tests/run-tests.js` 42 passed, 0 failed; `shoot.js` 115 shots, no errors; `lang-check.js` 11 languages, 0 problems; `final-shots.js` 63 images, no errors; `site-lang-check.js` 11 languages, 0 problems; `site-auth-check.js` 0 problems; `site-round10-check.js` 0 problems; `site-shot.js` no errors; `server-address-check.js` 26 checks, 0 problems; `site-sweep.js` 0 problems; `e2e-journey.js` 0 problems; `launcher-e2e.js` 0 problems. Not run: Electron window, native folder dialog, real installers on Windows/Mac, physical controller, Render deploy, live newer-release download, real phone.


## Round 14: web polish, install check, Lincoln guide and final tidy (round 14)

- **Page titles and share preview:** the website title is now “Oasis by Caravan Games — free launcher and game store”, with a fuller description, Open Graph and Twitter card tags, and a 1200x630 share image `site/share.png` built from the Caravan camel logo. The phone app has its own title, description and share tags.
- **Icons and manifests:** `site/favicon.png` (64), `site/favicon-32.png` (32) and `site/apple-touch-icon.png` (180) come from the Caravan logo. The website has `site/manifest.webmanifest` with 192, 512 and maskable icons and theme colour `#241911`. The phone app manifest now has `id`, `lang`, `dir`, categories and explicit `any` / `maskable` icon purposes. The PWA cache is `oasis-pwa-v10`.
- **404 page:** `site/404.html` is a small page with the logo and buttons back to the store (`/#store`), the home page and the phone app. `server/server.js` serves it with status 404 for missing website pages; missing API routes still return JSON.
- **Install check:** `tests/ui/pwa-install-check.js` uses Chromium to check the service worker, installability errors, manifest and real icon sizes, plus the website share preview, both manifests, favicons, 404 page and `/app/` redirect. Chromium reports no installability errors for the phone app.
- **Launcher Connection status keeps its text:** Settings refreshes every 1.5 seconds; the Connection panel now keeps the Test/Save result and the typed address while focus is in the panel, so the result no longer disappears.
- **WHAT_TO_TRY.md:** new guide at the top of the repo for Lincoln: the first ten things to click, the short list that needs real hardware, the one thing waiting on him (Render deploy in `DEPLOY.md`), and known limits.
- **Final tidy:** removed local temporary scripts and caches (`tools/_round10_*.py`, `__pycache__`, `tools/__pycache__`, `store/parts`); the remote repo has 307 files and about 16.6 MB of source, art, fonts and tests. Every test script named in this README exists and ran.
- **Checks:** `node tests/run-tests.js` 43 passed, 0 failed; `shoot.js` 115 shots, no errors; `lang-check.js` 11 languages, 0 problems; `final-shots.js` 63 images, no errors; `site-lang-check.js` 11 languages, 0 problems; `site-auth-check.js` 0 problems; `site-round10-check.js` 0 problems; `site-shot.js` no errors; `server-address-check.js` 0 problems; `site-sweep.js` 0 problems; `pwa-install-check.js` 0 problems; `e2e-journey.js` 0 problems; `launcher-e2e.js` 0 problems; `admin-shot.js` and `overlay-shot.js` completed without errors. Not run: Electron window, native folder dialog, real installers on Windows/Mac, physical controller, Render deploy, live newer-release download, real phone.
