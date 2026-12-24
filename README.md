# ぎゅーぽん！ (gyupon)

Draw a loop at a night festival: the colour with the fewest in it flies out, and friends it meets
fly along. One festival of 82 seconds, 27 stages on a road through three nights, a guided
practice, a festival of the day, and sixteen presents to wear. For phones, upright.

- `src/sim/`: the rules. `core.ts`, `stages.ts` (the 24 night stages) and the bots are
  written by `tools/port-core.mjs` from `tests/design/`: edit there, never here; `tests/parity.test.ts` proves it. `forecast.ts` draws the future,
  `daily.ts` says which twist a day has.
- `src/game/`: `main.ts` (screens, saving), `play.ts` (a running game), `hud.ts`, `guide.ts` (preview, hints),
  `shouts.ts`, `board.ts` (pieces of the night stages), `path.ts` (the map), `stages.ts` (what opens what),
  `dex.ts` (presents and what earns them), `zukan.ts` (the book of them), `share.ts` (the picture to show), `season.ts` (snow, golden friend),
  `prepaint.ts` and `words.ts` (letters, painted for the screen that comes next), `rehearse.ts` (draws everything once, unseen, so that nothing stalls the first time).
- `src/art/`: cast, what it wears (`wear.ts`), effects, letters and backgrounds, painted in code (Canvas 2D).
- `src/shell/`: everything a phone needs. The title of the game is `title` in `game.config.json`.

```
nix develop            # Node 22 (or use your own)
npm ci
npm run dev            # http://localhost:5173, add ?dbg=1 for window.__dbg, &day=2026-12-24 for another day
npm run build && npm run serve     # production build on http://localhost:8080
```

| Command | What it checks or makes |
|---|---|
| `npm run typecheck`, `npm test` | strict TypeScript, unit tests, purity of `src/sim/` |
| `npm run smoke` | production build in WebKit and Chromium at 375x549, 402x714, 440x796 |
| `npm run bots`, `npm run bots:selftest` | bot games against `tools/bots/gates.json` |
| `npm run bots:stages` | every night stage at three heights: the noisy human clears it, lazy habits do not, the finale brings about half of the points |
| `npm run bots:daily` | the three twists of the festival of the day |
| `node tools/hitch.mjs` | what would stall a first game: letters painted late, pixels read back, long frames |
| `node tools/moments.mjs`, `node tools/firsts.mjs` | frame times where they stalled once: practice, last bow, result; first seconds of each night stage |
| `npm run shots` | labelled screenshots (`tools/scenes.mjs`) into `.scratch/shots/` |
| `npm run frametime` | frame times with a slowed CPU |
| `npm run audio`, `audio:check`, `audio:proof` | render the sound, check the files, measure the mix |
| `npm run icons`, `npm run licenses` | icons and social card, `LICENSES.md` |
| `npm run rehearse` | update, offline, broken release, rollback on one origin |

`src/shell/app.ts` wires everything; a game supplies one `Game` object (see `src/game/main.ts`).
Browsers for the tests: `npx playwright install chromium webkit`. Rendering sound needs `ffmpeg`.

Licences: `LICENSES.md`.

## Release

Play: https://satoki252595.github.io/gyupon/

- Publish what is on `main`: `gh workflow run deploy.yml --ref main`, then tag the commit (`v1.0.0`, `v1.0.1`, ...).
  The workflow never starts by itself, and does nothing unless the repository variable `PAGES_ENABLED` is `yes`.
- Roll back: run it with the tag of the previous release, `gh workflow run deploy.yml --ref main -f ref=v1.0.0`.
  (Start it on `main`: GitHub lets only the default branch publish to Pages.)
- Which build is live: `game-build` in the source of the page.

## What a loop is worth

All numbers are in `T` at the top of `tests/design/core.mjs`.

- A friend counts `level` points: 1 at the start, one more with every まつり; on a stage one more with
  every quarter of the goal. During a まつり double. The tag on the big lantern shows the product.
- Every loop that flies or ties also lifts the total by 1 % for every second since the last one (at
  most 6 %), so drawing faster brings nothing extra.
- In a まつり a volley starts at x4, and one with fewer than 9 friends goes on as a spark.
- A shot with 4 friends lights two lanterns. After 6 s without a new one the next shot lights one.
- In the festival the loop after a failed one always flies.
- The last loop is worth 3 + (points of all shots / 390) ^ 0.75. On a stage it brings at most about as
  much as the stage did.

In the very first festival of a save (`fresh`) the giant waits until the first まつり is over, and two events are at least 9 s apart.
A card explains a thing once: it counts as told after a second on the screen, or when a new stroke pushed it away twice, and two cards are at least 5 s apart (`src/game/cards.ts`).

The bot `slow` is a first-timer with measured habits; its gates are in `tools/bots/gates.json`.
