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
| `npm run bots:stages` | every night stage at three heights: the noisy human clears it, lazy habits do not |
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

Nothing is published: the Pages workflow is manual and switched off. Licences: `LICENSES.md`.
