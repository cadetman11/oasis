# Oasis achievement hook

Games that Oasis starts can report their own achievements. Oasis shows them on the game page under **Achievements → Reported by the game**, with the label and detail the game sends. Oasis never invents or translates these labels.

## What the game gets

When Oasis starts a game (a store game, a game added with **Add a game file**, or an outside game that starts from a command or file), Oasis sets two environment variables:

| Variable | Meaning |
|---|---|
| `OASIS_ACHIEVEMENT_URL` | A local address on this computer, for example `http://127.0.0.1:51234/<secret>/achievement`. The secret changes each time Oasis starts. |
| `OASIS_GAME_ID` | The game's id in Oasis, for example `store-0ad`. |

Games from Steam, GOG or the web are started by other programs, so they do not get these variables. Flatpak games run in their own sandbox and usually cannot reach the local address.

## How to report an achievement

Send one JSON `POST` to `OASIS_ACHIEVEMENT_URL`:

```json
{
  "game": "store-0ad",
  "id": "first-boss",
  "label": "First boss",
  "detail": "Beat the tutorial battle"
}
```

- `game` must be the value of `OASIS_GAME_ID`.
- `id` is yours: 1 to 64 letters, numbers, dots, dashes or underscores. The same `id` is stored once per game.
- `label` is shown as written: 1 to 80 characters.
- `detail` is optional: up to 160 characters.
- A game can store up to 60 achievements.

From a shell:

```sh
curl -sS -X POST "$OASIS_ACHIEVEMENT_URL" \
  -H 'Content-Type: application/json' \
  -d "{\"game\":\"$OASIS_GAME_ID\",\"id\":\"first-boss\",\"label\":\"First boss\",\"detail\":\"Beat the tutorial battle\"}"
```

The reply is `{"ok":true,"already":false}` the first time and `{"ok":true,"already":true}` for a repeat. A bad request gets `400` with `{"ok":false,"error":"..."}`. You can check that the hook is running with `GET` on the same address with `/ping` instead of `/achievement` (keep the secret part).

## What Oasis counts itself

Oasis counts three milestones for games it starts, from launches and play time. They are labelled **Counted by Oasis** on the game page:

| Milestone | Rule |
|---|---|
| First launch | Start the game once from Oasis. |
| First hour | Play for 60 minutes in total. Oasis counts time while the game runs. |
| First week | Play on 7 different days. Oasis counts each day you play. |

Games from other stores show only what they report, because Oasis cannot count their play time. Oasis keeps the hook on `127.0.0.1` only, and stores reports in `achievements.json` in the Oasis data folder.
