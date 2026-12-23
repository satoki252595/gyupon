# ぎゅーぽん！ (gyupon)

Draw a loop at a night festival: the colour with the fewest in it flies out, and friends it meets
fly along. One festival of 82 seconds, three stages, a guided practice. For phones, upright.

- `src/sim/`: the rules. `core.ts` and `players.ts` (bots) are taken over from the design by
  `tools/port-core.mjs`, never edited; `tests/parity.test.ts` proves it. `forecast.ts` draws the future.
- `src/game/`: `main.ts` (screens, saving), `play.ts` (a running game), `hud.ts`, `guide.ts`, `shouts.ts`.
- `src/art/`: cast, effects, letters and backgrounds, painted in code (Canvas 2D).
- `src/shell/`: everything a phone needs. The title of the game is `title` in `game.config.json`.

```
nix develop            # Node 22 (or use your own)
npm ci
npm run dev            # http://localhost:5173, add ?dbg=1 for window.__dbg
npm run build && npm run serve     # production build on http://localhost:8080
```

| Command | What it checks or makes |
|---|---|
| `npm run typecheck`, `npm test` | strict TypeScript, unit tests, purity of `src/sim/` |
| `npm run smoke` | production build in WebKit and Chromium at 375x549, 402x714, 440x796 |
| `npm run bots`, `npm run bots:selftest` | bot games against `tools/bots/gates.json` |
| `node tools/hitch.mjs` | what would stall a first game: letters painted late, pixels read back, long frames |
| `npm run shots` | labelled screenshots (`tools/scenes.mjs`) into `.scratch/shots/` |
| `npm run frametime` | frame times with a slowed CPU |
| `npm run audio`, `audio:check`, `audio:proof` | render the sound, check the files, measure the mix |
| `npm run icons`, `npm run licenses` | icons and social card, `LICENSES.md` |
| `npm run rehearse` | update, offline, broken release, rollback on one origin |

`src/shell/app.ts` wires everything; a game supplies one `Game` object (see `src/game/main.ts`).
Browsers for the tests: `npx playwright install chromium webkit`. Rendering sound needs `ffmpeg`.

Nothing is published: the Pages workflow is manual and switched off. Licences: `LICENSES.md`.
