# What to try in Oasis — for Lincoln

Start here. This is the short list of what to click first, what needs a real computer or phone, and the one thing that is waiting on you.

## First ten things to click

1. **Open Oasis.** Start the launcher (`cd app && npm install && npx electron .`) and pick your language on the sign-in door. Sign in, make an account, or click **Continue offline** to look around as a guest.
2. **Connection.** On the sign-in door click **Server settings**, or after sign-in open **Settings → Connection**. Click **Test** on the default address. It says the public site is not deployed yet. If you run `node server/server.js` on this computer, enter `http://127.0.0.1:8787`, click **Test** (`Connected`), then **Save**.
3. **What's new.** On Home, open **What's new**. It shows the real 3.0.0 release notes: what is new, features, fixes and known limits.
4. **Store.** Open **Store**. Search for `tux`, click a tag chip, click **SuperTuxKart**, then **Add to library** (or start a download).
5. **Library.** Open **Library**. Switch Grid / List, search, try a smart collection chip, and open a game page.
6. **Downloads.** Open **Downloads**. Add a small store game, then try pause, resume and the speed limit in Settings → Downloads.
7. **Reviews and discussion.** On a store game page, post a review with stars, edit it, mark it helpful with a second account, and post a message in Discussion.
8. **Website.** Open <https://caravan-game.onrender.com> after the Render deploy, or `http://localhost:8787` today. Search the store, open a game, sign in with the same account, upload an avatar and switch the language to **العربية** and **עברית**.
9. **Phone app.** Open `/app/` in a phone browser (or on a computer) and install it. Sign in with the same account. Open **Profile** and check the **Connection** card.
10. **Settings and Big Picture.** In the launcher open **Settings**: language, overlay, controller, install folder and updates. Then open **Big Picture** and move with the keyboard or a controller.

## What needs real hardware

- Open the Electron launcher window on a real Mac, Windows PC and Linux desktop.
- Run `Oasis-Setup.exe`, `Oasis-Setup.dmg` and `Oasis-Linux.zip` on real systems. The builds are unsigned, so the system warns once.
- Try the native **Choose folder** dialog for the install folder.
- Play a downloaded store game, check file verification and rollback, and try the self-update from an older launcher version.
- Use a physical gamepad or wheel in Big Picture mode.
- Install the phone app on a real Android or iOS phone, add it to the home screen, and try touch controls.
- Listen to sound and music on real speakers, and read the text with real system fonts.

## The one thing waiting on you

**Deploy the website and server on Render.** Follow the short checklist in [DEPLOY.md](DEPLOY.md): Render Blueprint, service name `caravan-game`, Free plan, `OASIS_DATA`, `OASIS_OWNER=lincoln`, first account `lincoln` becomes owner, and the live-site test list. If you want me to deploy and check it from the workspace, save `RENDER_API_KEY` in Freebuff under **Settings → Project settings → Secrets** and tell me.

Until the site is live, `https://caravan-game.onrender.com` answers 404. The launcher keeps it as the default address; use **Connection** to point at a local server in the meantime.

## Known limits

- Render's free plan has temporary storage. Accounts, reviews and posts reset on redeploy and when the service sleeps and wakes. Attach a persistent disk for accounts that must last.
- The Mac build is for Apple chip Macs (arm64). There is no Intel Mac build.
- The overlay is experimental and off by default. It does not cover exclusive full-screen games, Steam/GOG games or Flatpak-sandboxed games.
- No Bazaar, no paid games, no cloud saves and no push notifications.
- Translations are best effort and need a native-speaker read before public launch.
