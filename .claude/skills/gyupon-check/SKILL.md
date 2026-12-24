---
name: gyupon-check
description: Full check of the gyupon repository before a commit or a release (types, unit tests, bots, phone smoke test, sound, screenshots, frame times, release rehearsal). Use when asked to check, verify or release gyupon.
---

# Check gyupon

Run from the repository root. Prefix long commands with `nice -n 10`; at most 4 processes at once.

1. After every change (seconds): `npm run typecheck && npm test && npm run bots`
   - after a change of the rules or a night stage also `nice -n 15 npm run bots:stages -- --jobs=6` (minutes; `--only=^n2_5` for one).
     A change of the rules also: `npm run bots:daily`.
     48 games cannot tell 62% from 70%: decide about ropes on 200 new seeds
2. Before every commit that touches the shell or the game (about a minute): `npm run smoke`
   - one size or test only: `npx playwright test --project=webkit-375x549 -g "words of the title"`
     (it tests `dist/`: build first; `TEST_SHARD=1 ... --shard=1/2` and `TEST_SHARD=2 ... --shard=2/2` can run at the same time)
3. After a change of the pictures: `npm run build && npm run shots`, then LOOK at
   `.scratch/shots/<engine>/sheet.png`. New scenes go into `tools/scenes.mjs`.
4. After new words or a change of a letter size: `npm run build && node tools/hitch.mjs --speed=8` (a letter
   painted during a game costs a frame; all strings live in `src/game/words.ts`).
   Then `node tools/moments.mjs` and `node tools/firsts.mjs --bot=none` (frames at first appearances; with a bot its thinking shows up as long frames)
5. After a change in `tools/audio/`: `npm run audio` (or `npm run audio -- sfx`), then
   `npm run audio:check && npm run audio:proof`. Commit `public/audio/` and
   `src/audio/manifest.json` together. The numbers do not replace listening.
6. After a change of the drawing: `npm run build && npm run frametime`, before and after, on an
   otherwise idle machine. Headless numbers only compare builds; real phones decide.
7. Before a release: `npm run build && npm run licenses` (commit `LICENSES.md`), then
   `npm run rehearse -- --prev=<build that is live now>`.

Rules that keep it working
- No test makes a sound: open browsers only with `launch()` of `tools/browser.mjs`, and take `test` from `e2e/helpers.ts`
  (both silence every page, `tools/silence.mjs`). Never play a sound file through the speakers.
- `src/sim/` has no DOM, no clock, no `Math.random`; imports there end in `.ts` (Node runs them).
- Every localStorage key and cache name goes through `ownKey()`.
- One pixel read per frame at most while somebody plays (`src/shell/repaint.ts`): each costs 1.7 ms on an iPhone.
- Pictures stay under 100 MB at 440x796: letters belong to a screen (`words.ts`, `prepaint.ts`), pieces to a stage.
- A new save format: raise `version` in `createSave` and add a migration; never change an old one.
- Publishing is the owner's decision, for every release anew: do not start the `deploy` workflow without it. How: README, "Release".
