# Oasis status

Oasis by Caravan Games is a desktop launcher (Electron), a public website and phone app (PWA), and a plain Node account + store server. The store has 20 free, open-source games plus Caravan Games titles. All text is in 11 languages: English, Portuguese, Arabic, Hebrew, Spanish, Russian, Chinese, Japanese, Italian, Monégasque and German. English is always the fallback.

## What works

- **Launcher:** Home, Store shelves and search, game pages, Library (grid/list, scan, smart collections, saved views), Downloads (queue, pause/resume, speed limit, retry, clear), Updates, Storage, Friends, Profile, Settings (with Connection: current server, Test, Save, Use default), Big Picture, achievements and milestones, release notes, GitHub self-update.
- **Store text:** short and long descriptions, tags and Caravan titles are translated into all 11 languages. Game and studio names stay unchanged. Store shelves and tag search work in Arabic and Hebrew. Latin brand names stay together in Arabic and Hebrew text.
- **Server:** accounts with hashed passwords and sessions, library, friends, profiles with avatars, reviews (write, edit, delete, helpful), discussion (post, reply), reports that hide an item after three different players, owner-only admin endpoints, rate limits. Errors return a short code plus the player's language, with English fallback.
- **Website and phone app:** shared accounts with the launcher, 11 languages with right-to-left layout, profile with avatar/library/friends/my reviews, game pages with reviews and discussion (post, reply, report, hide), offline and error messages in the player's language, a Connection card to test and save a server on the player's own computer, page titles and share preview, favicons and manifests from the Caravan logo, and a small 404 page that leads back to the store. Chromium reports no installability errors for the phone app.
- **Release:** GitHub Actions builds Mac, Windows and Linux launchers and refreshes the project zip on release `v3.0.0`. The project zip `Oasis-by-Caravan-Games.zip` is in the repository and attached to the release.
- **Checks that pass here:** `node tests/run-tests.js` (43 checks), launcher `shoot.js`, `lang-check.js`, `final-shots.js` and `launcher-e2e.js` (real server, real GitHub release, real Teeworlds download), website/phone `site-lang-check.js`, `site-auth-check.js`, `site-round10-check.js`, `site-shot.js`, `server-address-check.js` (Connection card against real servers), `site-sweep.js` (English, Arabic, Hebrew at three sizes), `pwa-install-check.js` (service worker, installability, manifest, icons, share preview, 404 page) and `e2e-journey.js` (full new-player journey on a fresh server).

Start with [WHAT_TO_TRY.md](WHAT_TO_TRY.md) for the first ten things to click and the one thing waiting on Lincoln (Render deploy).

## Needs real-hardware testing

- Open the Electron launcher window on a real Mac, Windows PC and Linux desktop (the window itself was not opened in this headless workspace).
- Native "Choose folder" dialog (`chooseInstallDir`) on each system.
- Real installers: `Oasis-Setup.exe` on Windows, `Oasis-Setup.dmg` on a Mac, `Oasis-Linux.zip` on Linux. The builds are not code-signed, so the OS warns once.
- Installing and launching a downloaded store game, file verification and rollback, and the self-update from an older launcher version to the newest release.
- Physical gamepad and steering wheel support.
- Real phone (Android/iOS) install of the PWA, touch controls, and add-to-home-screen.
- Sound and music on real speakers; font rendering on real system fonts.
- Render deployment with a real browser and a persistent disk.

## Not built or still limited

- **Overlay:** experimental and off by default. It uses a separate window and never injects into games. It does not cover exclusive full-screen games, Steam/GOG games, or Flatpak-sandboxed games. In-game browser, achievements, notes, FPS counter and friends chat are limited by that design.
- **Render deploy:** `render.yaml` and the short checklist in `DEPLOY.md` are ready, but nothing was deployed from this workspace. The public site `https://caravan-game.onrender.com` still answers 404; the launcher keeps it as the default address and players can point at a local server in Connection settings. Free Render storage is temporary, so the JSON database resets unless a persistent disk is attached.
- **Signing and notarization:** no paid Apple or Windows certificate is bought. Installers are unsigned and trigger a warning.
- **Not part of Oasis:** no Bazaar (cancelled), no paid games, no Steam/GOG library import, no cloud saves, no push notifications, no store checkout.
- **Translations:** game names, studio names, user reviews and discussion posts stay in the language the player wrote. Portuguese, Spanish, Italian, German, Russian, Chinese, Japanese, Arabic, Hebrew and Monégasque store text was translated in this project and needs a native-speaker read before public launch.
- **Admin app:** covers accounts, downloads, reports and uploads only; it is not a full store editor.

## Round history

See the round sections in [README.md](README.md) for what changed in each round.
