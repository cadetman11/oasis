# Oasis by Caravan Games — status

Updated 17 December 2026 (evening). Source is on GitHub: `cadetman11/oasis`, branch `main`.

## What was found

- `https://caravan-game.onrender.com` answered **"Not Found"** when checked (still 404 on 17 December).
- The `site` folder of `caravan-games-download` is the old static Caravan Games landing page:
  Windows/Mac/Linux download links for Road to Jerusalem and Play Chip Casino, no accounts or login.
  Files: `index.html`, `style.css`, `page.js`, `icon.png`, `jerusalem.svg`, `casino.svg`.

## Phase 1 — core Oasis

| # | Item | Status | Details |
|---|---|---|---|
| 1 | Rename to "Oasis by Caravan Games" | Done (not packaged here) | Package metadata, window title, about, dock/tray icon, overlay, crash window, app id `games.caravan.oasis`, `build.py` and `installer.nsi` renamed. `config.migrate()` copies old `Caravan Games` user data once (tested). Installers themselves were not built here (needs a Mac / NSIS). |
| 2 | Branding | Done | Navy + brass sidebar. Home top shows Caravan Games' own banners for Road to Jerusalem and Age of Sail (SVG art made for Oasis; Age of Sail "in development"). Store games use their own art only on their own cards/pages. Checked in screenshots. The original Caravan Games camel logo is kept in the launcher (door, sidebar, big picture, app icon `app/icon.png`, `src/icon.svg`) and on the website and PWA. The website and PWA use the old Caravan Games red and yellow colours (warm brown, gold, red buttons, serif headings). |
| 3 | Store, 20 games | Done, 3 links pending | `store/games.json`: 20 games, 53 verified links (mac/win/linux), 4 Linux via Flathub, 3 marked pending with official explanation: Unknown Horizons (Linux), Pioneer (macOS), Speed Dreams (macOS). Real licence texts, authors, project links, icon, 3 real screenshots and a full description for every game. Browse, search, tags, add to library, install. |
| 4 | Library and scanner | Done (Linux paths tested; Mac/Windows paths not run) | Own games, store games, external games. Launches `.dmg`/`.app`, `.exe`, Linux binaries/AppImage/Flatpak; Steam games start Steam quietly first. Scanner reads Steam libraries, Epic, GOG, itch.io and standalone apps; "Add all" with name/art matching (tested on a fake Linux home: Steam, GOG, itch found and matched; Epic parser written but untested). |
| 5 | Accounts and biometrics | Partial | Accounts are shared: Oasis launcher, website login/profile and PWA all use the same server accounts; owner can see owner tools. Launcher has Touch ID / Windows Hello / Linux fprintd code through OS helpers (`security`, PowerShell WinRT, `fprintd-verify`) for sign-in and purchase/install confirmation, with password fallback and "remember this device". The server protocol and password fallback are tested; the real biometric prompts could not be run here. |
| 6 | Downloads, play time, patches, offline, rollback, crash popup | Done, real installers not run | Download manager: queue, pause/resume with Range, speed limit, cancel/remove, verify files (hash repair), disk space check. Play time and last played. Patch notes / "What's new" after updates. Offline mode starts installed games without internet. Road to Jerusalem update keeps `.prev` copy and rolls back. Crash popup with Copy log. Pause/resume, speed limit, cancel, update and rollback are unit-tested. |

## Phase 2 — community and feel

| # | Item | Status | Details |
|---|---|---|---|
| 7 | Avatars and backgrounds unlocked in games | Done | Unlock rules per game by play time / milestones; profile shows unlocked items, locked ones with the requirement, "Use" equips them; server rejects locked items and validates images. |
| 8 | Reviews and discussions | Done | Per-game Reviews tab (1–5 stars + short review) and Discussion tab (posts + replies) with report and hide. 3 reports auto-hide an item until the owner checks it. Server tested; UI tested with the mock bridge. |
| 9 | Smart collections | Done | Auto collections: installed here, controller ready, handheld/Deck, most played, Caravan & Oasis, from Steam, tags, play time. Own collections can be added (Alt-click removes a ★ one). |
| 10 | Keyboard layout detection, controller, big picture | Partial | Layout is detected and shown; controller and keyboard/gamepad navigation work in the DOM-driven UI, including Big picture (TV) mode. Tested in Chromium UI with mock bridge; a physical controller was not available. |
| 11 | 11 languages + RTL | Done, Monégasque partial | en, pt, ar, he, es, ru, zh, ja, it, mc, de — 264 keys each, same placeholders, validated by test. Arabic and Hebrew switch the layout to RTL (screenshot checked). Default follows the system language. Monégasque is best-effort: genuine words where known, several entries fall back to French/English. |
| 12 | In-game overlay | Partial (never run inside a real game) | Separate transparent always-on-top window: browser, achievement tracker, notepad, FPS counter, friends chat. Off by default; safe mode option. Hooked to a hotkey in the launcher; not tested over a real fullscreen game. |

## Other products

| # | Item | Status | Details |
|---|---|---|---|
| 13 | Oasis phone app (PWA) | Done | `site/app/`: add to home screen, manifest, icons, service worker/offline page; login, library, friends, store, reviews, profile. Checked in a 390×844 mobile Chromium session (no JS errors). |
| 14 | Mac admin app | Built, not visually checked | `admin/`: Electron app, owner-only. Accounts, downloads, reports, uploads (launcher builds, store games; no mods — Bazaar is cancelled). Endpoints tested with curl; the window itself was not rendered in this VM. |

## Builds, release and deployment (17 December 2026)

Release: <https://github.com/cadetman11/oasis/releases/tag/v3.0.0> — title "Oasis by Caravan Games 3.0.0".

| Asset | Size | Built on | Checked here |
|---|---|---|---|
| `Oasis-Setup.dmg` (Mac, Apple chip) | 89,569,096 | macOS 15 runner (`mac.yml`, Intel runner: the arm64 runner queue was delayed) | HTTP 200; download is `89 56 90 00` UDIF disk image. Not opened on a Mac. |
| `Oasis-Setup.exe` (Windows installer) | 89,439,326 | Windows runner (`build.yml`, NSIS) | HTTP 200; starts with `MZ` (Windows program). Not run on Windows. |
| `Oasis-Windows.zip` (Windows, no installer) | 127,855,498 | Windows runner | HTTP 200; starts with `PK` (zip). Not run on Windows. |
| `Oasis-Linux.zip` | 119,190,623 | Ubuntu runner | HTTP 200; downloaded here: 224 entries, zip test OK, `Oasis/oasis` and `install.sh` are executable, app, store and camel logo inside. |
| `Oasis-by-Caravan-Games.zip` (source) | about 13 MB | GitHub runner from `main` | Downloaded: zip test OK, README download table, fixed `build.py`, website links inside. |

- Website links (`site/index.html`) and README download links point to the four files above; all four URLs answer HTTP 200.
- Logo: the old Caravan Games logo from `cadetman11/caravan-games-download/site/icon.png` (sha256 `1b63bb29…`) is byte-for-byte the same in `app/icon.png`, `app/ui/art/caravan-logo.png`, `admin/icon.png` and now `site/icon.png`. The PWA icons are the same camel on brown. The unused new drawing `app/ui/art/oasis-logo.svg` was deleted.
- Render: `render.yaml` is ready — service `caravan-game`, runtime node, plan free, start `node server/server.js`, health check `/`, `OASIS_DATA=/opt/render/project/src/server/data`, `OASIS_OWNER=lincoln`. The server reads `PORT` and listens on `0.0.0.0`. On 17 Dec 2026 `https://caravan-game.onrender.com` answered `404` with `x-render-routing: no-server`, so the name is free for the new service. Exact one-time steps are in `DEPLOY.md`. Not deployed: this workspace has no Render login or API key.
- The installers were not run on real Windows or Mac computers here: no such machine is available in this workspace.

## Launcher UI redesign (17 December 2026)

- New look for the launcher window, overlay window and crash window: warm ink (espresso) surfaces, Caravan gold for actions, lantern red for accents, small radii, thin rules, no blue gradients.
- Self-hosted fonts (OFL): Fraunces (display), IBM Plex Sans (interface), IBM Plex Mono (numbers and logs) in `app/ui/fonts/` (232 KB total, Latin and Latin-ext). The website and PWA load the same fonts from `site/fonts/` and `site/app/fonts/`; the old red and yellow website colours and the camel logo stay.
- Sign-in window: two panels — brand panel with the camel logo and title, form panel with fields, Sign in button, language and website link.
- Home: one large featured hero (Road to Jerusalem) with a side card for Age of Sail, then Jump back in, Free in the Oasis store and Library rows. Store search is a normal-width field; settings checkboxes drawn in the theme; uppercase micro-labels; RTL letter-spacing fix.
- Checked in headless Chromium with the mock bridge: `tests/ui/shoot.js` all 14 screens, no console errors; `tests/ui/site-shot.js` website, PWA and game dialog, no errors. Not seen in the real Electron window (no display in this VM).

## What was verified here

- `node tests/run-tests.js`: **22 passed, 0 failed** — catalogue/licences/art, 11 language files, system language,
  keyboard layout, old-data migration, downloads (pause+resume hash match, speed limit, cancel), Road to
  Jerusalem `site-manifest.json` incremental sync (only changed file, fallback when the manifest is bad or
  missing), installer program finding and zip extraction, launcher update + rollback, library scan, server API
  (accounts, profile, unlocks, play time, friends, messages, reviews, posts, reports/hide, store, downloads
  counter, owner-only studio uploads, legacy `/api/studio/signin` + `/api/studio/launcher`), static website,
  PWA files, store art, path-escape protection.
- Launcher UI in headless Chromium with a mock bridge: 14 screenshots looked at (door, Home, Road to
  Jerusalem page, Library, Scan/Add all, Store, Store game page, Reviews, Discussion, Downloads, Profile,
  Settings, Arabic RTL, Big picture). No console errors. Found and fixed a render loop in the Play button.
- Website + PWA in headless Chromium against the real server: home, sign-in, store dialog with download
  buttons and review form, phone PWA signed in — screenshots looked at, no JS errors.
- All JS files pass `node --check`; `build.py` passes `py_compile`.

## What was not run (honest list)

- **The Electron window itself** could not be started in this cloud VM (no display; Xvfb/XKB failed to start
  here). So `app/main.js` IPC, the overlay window, the crash window and the admin window were only
  syntax-checked and their modules tested in Node; the visual UI was tested in Chromium with a mocked bridge.
- **No Mac, no Windows.** `build.py` packaging, `installer.nsi`, the `.dmg`, Touch ID and Windows Hello
  prompts, and real `.dmg`/`.exe`/`.app` launches were not executed or built.
- **No real game install** through the store download manager (requires the Electron window); direct links,
  download engine, archive extraction and executable finding were tested separately.
- **A physical controller and real fullscreen overlay** were not available.
- **Render deployment**: `render.yaml` is ready, not deployed. The free plan has no persistent disk, so the
  JSON database resets on restart/deploy; use a persistent disk for lasting accounts.

## Server and data notes

- Server: `server/server.js`, no dependencies, routes under `/api/oasis/*` plus old `/api/studio/*`.
- Store art served at `/store/...`; website at `/`, PWA at `/app/`.
- Store download buttons on the website currently open the verified official project links; they do not
  proxy downloads through the server.

## Round 2 design polish (Dec 17)

- Sign-in panel: hand-made SVG illustration `app/ui/art/door-scene.svg` (dusk city, dunes, camels, palm, lantern).
- Store: icon search box, result count, platform marks (M/W/L) per card, reset button in empty state.
- Game page: hero, actions, meta line, tabs; About in two columns (description + screenshots | details, build, features); reviews score block.
- Library: count next to smart collections. Downloads: summary bar + state edges. Friends: online ring. Profile: stat chips. Settings: two-column grid.
- Screenshots looked at: 18 screens at 1280x820, plus 1024x700 and 1600x1000 runs (Friends, store empty state, Hebrew RTL store page, Big picture focus ring). No console errors.
- Tests: `node tests/run-tests.js` 22 passed, 0 failed.
- Release assets rebuilt on GitHub runners after this round; local project zip refreshed from main.

## Round 3 craft pass (Dec 17)

- Motion: view/tab transitions, card hover/press, focus rings, toast with icon, shimmering progress bar, skeleton loading, reduced-motion off switch.
- Art: 5 empty-state SVGs (library, downloads, friends, reviews, search) and a redrawn 26-icon set (added trophy, clock, chat, copy, check, pause, refresh, plus, external, info).
- Big picture: full TV layout, LB/RB shoulder tabs (Q/E, PgUp/PgDn, pad LB/RB), spatial D-pad focus, on-screen hints, focus kept across refreshes, active tab follows the view.
- Own games: Road to Jerusalem and Age of Sail pages rebuilt as flagship pages (banner hero, tagline, main action, version from patch notes, What's new, details panel). Age of Sail marked In development.
- Screenshots looked at: 29 at 1280x820 (incl. big picture home/library focus/store/detail, Age of Sail, toast, empty library/downloads/friends/reviews) plus key 1024x700 and 1600x1000 shots. No console errors.
- Tests: `node tests/run-tests.js` 22 passed, 0 failed.
- Release assets rebuilt on GitHub runners; local zip refreshed from main.

## Round 4 finish pass (Dec 17)

- Website: richer store cards (art, Free tag, icon, studio, note, platform marks, Open details); phone header and cards fixed; PWA store marks, Free pill, Age of Sail icon fix, cache v3.
- Admin app: espresso/gold/lantern theme with Fraunces + Plex fonts and Caravan logo; sidebar tabs Overview/Accounts/Downloads/Uploads/Reports; stat row, download bars, filterable tables; screenshots in `tests/ui/admin-shot.js`.
- Launcher: quick search (Ctrl/Cmd+K) across library and store; library sort (name, play time, last played, size); store tag chips verified (20 -> 2 for Racing); Home "Your games" strip; settings sections Account / Downloads (speed limit) / Overlay / Language / Controller / About; new keys in all 11 languages.
- i18n: ar/he most-used screens have no leftover English (only "Oasis Store" and "{p}"); RTL dialog buttons, inputs, and log text checked in Arabic; Monégasque marked best effort.
- Own games: no usable real gameplay screenshots in the repos (icons, UI banner, minimap only; no Age of Sail repo), so pages keep the single banner.
- Checks: tests 22 passed; launcher 40 shots, site/PWA 11 shots, admin 7 shots; no console errors.
- Release assets rebuilt and zip refreshed after push.

## Round 5 quality and bug hunt (Dec 17)

- Launcher errors: plain sentences everywhere (install, rollback, scan, update, play, Flatpak, download
  install, IPC catch); downloads map network and disk errors to plain text; failed view shows a plain
  message with Try again; startup failure shows the sign-in door with a plain message.
- Offline sign-in only accepts the saved key with an empty password (biometric); typed passwords always
  go to the server.
- Edge cases: long names/descriptions, empty library, paused/resumed, failed download with Retry,
  rollback, 12 scan results, signed out, wrong password, server unreachable, 940x620 and 1920x1080.
- Keyboard/controller: tiles Enter/Space + role=button, screenshot buttons, Escape closes dialogs,
  focus after open/back, dialog guard in big picture, B closes dialogs, hints match buttons.
- Languages: `tests/ui/lang-check.js` checks 11 languages x 6 screens: 0 cut-off/overflow/raw keys.
  Fixed a crash when changing language on the sign-in door (drawShell with no account).
- Server: rate limit on sign-in/register, timing-safe key compare, password cap, safe password check,
  session pruning, report fix (one per person, 3 distinct players hide, author/owner ignored),
  static hardening (null byte, backslash, dotfiles, symlink realpath, licence path, stream errors),
  non-object JSON bodies ignored. 6 new tests (28 total).
- Stale text: old launch-download site + README updated to Oasis; About link to oasis repo; changelog
  title marked "(now Oasis)"; README and DEPLOY.md exact for a first-time user.
- Not run: Electron window (no display), installers on real Windows/Mac, physical controller, Render
  deploy (needs RENDER_API_KEY and GitHub connected in Render).

## Round 6 first hour, overlay, incremental updates, collections, downloads (Dec 17)

- Welcome flow: 4 steps (language, account or offline, scan, done), Skip/Back/Next, Escape skips,
  shown once via `settings.welcomeDone`; 29 new keys in all 11 languages (309 keys each).
- Guest mode: `settings.guest` shows the shell without an account; Friends/Profile show a sign-in
  card; Settings shows a Guest card; signing in clears guest.
- Fresh Home: flagship hero, Start here panel when nothing is installed, store picks spread across
  the catalogue, saved views (Installed here, Controller ready, Most played + customs) with counts,
  What's new from the changelog; fixed `state.games` to always return games (guest needs it) and
  `whatsNew` to show only after a version change.
- Overlay: fixed `wire()` dropping handler results (achievements, chat never reached the window),
  added state push on show, close handler, centering, `shortcutOk` in status and Settings warning,
  notepad load, browser toolbar + load error + GitHub default page, chat/friends refresh, FPS panel
  wording, focus styles. Limits stated in Settings and overlay: separate window only, no game FPS,
  no exclusive fullscreen.
- Incremental updates: `app/game-backup.js` (keepBackup/restoreBackup); main.js backup meta and
  rollback use it. New test: v1 to v2 downloads only changed files (2 of 4), reuses 2, removes
  `old.txt`, snapshot/damaged detects tamper and missing, rollback restores v1 exactly.
- Smart collections: `app/ui/collections.js` (DEFAULTS, matchRule, ruleFor, filterGames, countFor,
  savedViews); Library chips show counts; Home saved views open the filtered Library.
- Downloads: `pauseAll`, `resumeAll` (addedAt order), `clearFinished`; UI queue badges, Pause all,
  Resume all, Clear finished; test covers queue order A/B/C, pause/resume all, clear, and speed
  limit timing.
- Checks: 31 tests pass; `tests/ui/shoot.js` 69 shots (welcome 1-4, guest Home/Friends/Settings,
  fresh account Home, saved views, downloads queue/pause/resume/clear, library counts); new
  `tests/ui/overlay-shot.js` 6 shots (browser, achievements, notepad, FPS, friends chat, narrow);
  lang-check 11 languages 0 problems; no console errors.
- Not run: Electron window, overlay over a real game, installers on real Windows/Mac, physical
  controller, Render deploy.

## Round 7 store and library look and feel (Dec 17)

- Art: `tools/make-cover-art.js` draws 22 covers (600x800) and 20 banners (1280x720) as plain SVG
  shapes; 20 store games in `store/art/<slug>/`, Caravan titles in `app/ui/art/covers/`. Contact
  sheet checked visually. games.json cover/banner, catalog.js, server store API (coverUrl,
  bannerUrl), main.js BUILT_IN/uiGame cover.
- Store: hero carousel + six shelves with See all + portrait grid; search and tag chips still work.
- Home: library-first order (hero, start, your games, jump back, saved views, what's new, wide store
  picks).
- Game page: banner + cover thumb + play/install bar with platform marks, score badge (getReviews)
  and play time; secondary actions below. Store detail hero uses banner and cover.
- Library: Grid/List toggle, portrait cover tiles, list rows with thumbs, paged 48 + Show more;
  200-game mock first render ~10 ms.
- i18n: 17 new keys x 11 languages (326 keys each). lang-check skips `.rowrail` children (shelf
  scrolls sideways on purpose).
- Fixed after screenshot review: grid density (libgrid 150px, grid 180px), external no-cover tiles
  now portrait icon cards, list thumbs use contain for icons, IN DEVELOPMENT badge no-wrap,
  score badge normal case.
- Checks: 32 tests pass; 86 shoot screenshots (normal 1280, small 940x620, large 1920x1080) with
  no errors; lang-check 11 languages 0 problems.
- Not run: Electron window, installers on real Windows/Mac, physical controller, Render deploy.

## Round 8 website/PWA art, storage, updates, achievements (Dec 17)

- Website: store cards use coverUrl, feature banner on home store section uses bannerUrl+coverUrl,
  dialog shows bannerUrl and cover; Caravan pages keep art/jerusalem.svg and art/age-of-sail.svg.
  Phone PWA: 2-column cover cards, featured banner, covers in library rows and detail; Caravan
  covers in site/art/covers; PWA cache v4.
- Art depth: generator adds light glow, haze, floor shadow, mist, emblem glow and feDropShadow;
  44 SVGs regenerated; contact sheet checked.
- Backend: storage action (dirSize per installed game), updatesList (store label change + web
  site-manifest version), chooseInstallDir (native dialog, writable check), installDir setting,
  per-game dir recorded at install. Uninstall/browse use the recorded folder.
- UI: Updates and Storage nav pages, install folder panel in Settings, achievements panel with
  progress on game and store detail pages, honest "no screenshots/achievements yet" text.
- RTL/contrast: direction-aware shopfront shade, text-shadow on hero text, unicode-bidi plaintext
  for game names; ar/he shots at small and large sizes checked.
- i18n: 33 keys x 11 (359 each). Checks: 34 tests pass; shoot 99 shots no errors; lang-check 11
  languages 0 problems; site-shot desktop+phone no errors.
- Not run: Electron window, real folder dialog, installers on real Windows/Mac, physical
  controller, Render deploy.

## Round 9 website/PWA languages + accounts, launcher self-update, achievement hook (Dec 17)

- Website and PWA: 11 languages in `site/i18n/` (213 keys each), picker in header, device + account
  storage, Arabic/Hebrew RTL, shared keys equal to launcher text. Profile library on account,
  reviews show signed-in player and (you), sign out; session survives reload. New
  `POST /api/oasis/library`. PWA cache v5.
- Launcher: GitHub latest release check, right file per system (exe/dmg/Linux zip), streamed
  download with size and SHA-256 digest check; Settings update panel with real release notes in
  What's new, download/open file, verified hash. New release will show as update; 3.0.0 is newest.
- Achievements: local hook server (`app/achievement-hook.js`, `docs/achievements-hook.md`) with env
  `OASIS_ACHIEVEMENT_URL` / `OASIS_GAME_ID`; milestones counted by Oasis (first launch, first hour,
  7 days with a game) with progress; game pages list Oasis-counted and game-reported groups.
- i18n launcher: 26 keys x 11 (385 each). Tests: 38 pass. shoot 103 no errors; lang-check 11/0;
  site-lang-check 11/0; site-auth-check 0 problems; site-shot no errors.
- Not run: Electron window, live newer-release download, native dialog, real installers,
  physical controller, Render deploy.

## Round 10 store languages, localized errors, real-server social, website account pages (Dec 17)

- Store text: `store/i18n/` 11 languages, 82 tags + 23 games (20 store + 3 Caravan); names and
  studios unchanged; English fallback. Server `/api/oasis/store` localizes short text, Caravan
  descriptions and tags, returns `caravan`. Launcher catalogue localizes store and built-in
  titles; shelves use `tagKeys` so Arabic/Hebrew shelves work. Website/PWA reload store on
  language change; PWA adds Caravan shelf and localized Caravan detail.
- Errors: `server/i18n/` 44 keys x 11; `fail()` returns `{ok:false, code, error}` localized from
  `X-Oasis-Lang`/`?lang=`, English fallback. Launcher/website/PWA send the header; offline text
  localized. Checked wrong password, taken name, rate limit, offline.
- Social on real server: review edit/helpful toggle/delete/my reviews; review and post report
  hide after 3 different players; owner-only stats/uploads/hide; website discussion form with
  reply/report/hide; launcher helpful/edit/delete; PWA helpful/edit/delete.
- Website account pages: profile grid with avatar upload, bio, library, friends search/add/remove,
  my reviews edit/delete; phone sign-in and profile; desktop + phone screenshots.
- Visual fixes: `dir="auto"` on descriptions (launcher/site/PWA), removed duplicate Downloads
  heading in launcher Settings, styled website file picker, profile scroll offset.
- i18n: launcher 396 keys, site 239 keys (11 languages). PWA cache v6.
- Checks: 41 tests pass; shoot 103 no errors; lang-check 11/0; site-lang-check 11/0;
  site-auth-check 0; site-round10-check 0 problems; site-shot no errors.
- Not run: Electron window, native dialog, real installers, physical controller, Render deploy,
  live newer-release download.
