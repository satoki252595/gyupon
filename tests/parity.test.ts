/**
 * Parity: the rules in src/sim play exactly the games of the design. tests/design holds the files
 * of the design untouched; both sides get the same seeds and the same commands, and every state
 * and every event on the way has to be equal.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeBot as ownBot } from '../src/sim/players.ts';
import * as own from '../src/sim/rules.ts';
import { TWISTS } from '../src/sim/daily.ts';
import { mulberry32 } from '../src/sim/rng.ts';
// @ts-expect-error: plain JavaScript, as delivered by the design
import * as design from './design/core.mjs';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const D = design as Any;
const HEIGHTS = [549, 666, 678, 830];
const MODES = ['run', 's1', 's2', 's3', 'tut'] as const;
const NIGHTS = Object.keys(own.STAGES).filter((m) => m.startsWith('n')) as own.Mode[];

/** Plays both sides; `commands` sees the design's state only. */
function same(seed: number, mode: own.Mode, H: number, ticks: number, commands: (s: Any, tick: number) => own.Command[], cfg?: Partial<own.StageConfig>): number {
  const a = D.createGame(seed, mode, { W: 375, H, cfg });
  const b = own.createGame(seed, mode, { W: 375, H, cfg });
  let events = 0;
  for (let i = 0; i < ticks && a.phase !== 'over'; i++) {
    for (const c of commands(a, i)) {
      D.act(a, c);
      own.act(b, c);
    }
    const ea = JSON.stringify(D.step(a)), eb = JSON.stringify(own.step(b));
    if (ea !== eb) expect(eb, `events, seed ${seed} ${mode} tick ${i}`).toBe(ea);
    if (ea !== '[]') events++;
    if (i % 60 === 0) {
      const sa = JSON.stringify(a), sb = JSON.stringify(b);
      if (sa !== sb) expect(sb, `state, seed ${seed} ${mode} tick ${i}`).toBe(sa);
    }
  }
  expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  return events;
}

/** Any finger: strokes of all shapes, taps, jumps out of the page, lifts without a press. */
function finger(seed: number): (s: Any) => own.Command[] {
  const r = mulberry32(seed * 31 + 5);
  let left = 0, a = 0, cx = 0, cy = 0, R = 0, turn = 0;
  return (s) => {
    if (left <= 0) {
      if (r() < 0.9) return r() < 0.02 ? [{ type: 'up' }] : [];
      left = 5 + Math.floor(r() * 45);
      a = r() * 7; cx = r() * 375; cy = 90 + r() * (s.H - 90); R = 15 + r() * 110; turn = (r() < 0.5 ? -1 : 1) * (0.1 + r() * 0.3);
      return [{ type: 'down', x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R }];
    }
    left--;
    a += turn;
    if (left === 0) return [{ type: 'up' }];
    return [{ type: 'move', x: cx + Math.cos(a) * R + r() * 6, y: cy + Math.sin(a) * R + r() * 6 }];
  };
}

describe('parity with the design', () => {
  it('the copy in tests/design is the version the game was built from', () => {
    const text = ['core', 'stages'].map((f) => readFileSync(join(import.meta.dirname, `design/${f}.mjs`), 'utf8'));
    expect(createHash('sha256').update(text.join('')).digest('hex').slice(0, 12)).toBe(own.CORE_ID);
  });

  it('200 seeds with random fingers, all modes and heights', () => {
    let events = 0;
    for (let seed = 1; seed <= 200; seed++) events += same(seed, MODES[seed % 5]!, HEIGHTS[seed % 4]!, 1500, finger(seed));
    expect(events).toBeGreaterThan(5000);
  }, 60_000);

  it('all 24 night stages, random fingers', () => {
    expect(NIGHTS).toHaveLength(24);
    NIGHTS.forEach((mode, i) => { for (let k = 0; k < 3; k++) same(900 + i * 3 + k, mode, HEIGHTS[(i + k) % 4]!, 1500, finger(i * 3 + k)); });
  }, 60_000);

  it('whole games of a careful player, to the end', () => {
    for (let seed = 301; seed <= 316; seed++) {
      const bot = ownBot('human', seed);
      same(seed, MODES[seed % 4]!, HEIGHTS[seed % 3]!, 9000, (s) => bot.tick(s) as own.Command[]);
    }
  }, 60_000);

  it('the twists of きょうの まつり, a careful player and random fingers', () => {
    TWISTS.forEach((w, i) => {
      const bot = ownBot('human', 77 + i);
      same(20261224 + i, 'run', HEIGHTS[i]!, 9000, (s) => bot.tick(s) as own.Command[], w.cfg);
      same(20260101 + i, 'run', HEIGHTS[i + 1]!, 3000, finger(i), w.cfg);
      expect(own.createGame(1, 'run', { cfg: w.cfg }).cfg).toEqual({ ...own.STAGES.run, ...w.cfg });
    });
    expect(own.createGame(1, 'run').cfg).toBe(own.STAGES.run);
  }, 60_000);

  it('the preview says the same on both sides', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = own.createGame(seed, 'run', { W: 375, H: 666 });
      for (let i = 0; i < 40; i++) {
        const c = own.circle(s, 40 + ((i * 53) % 300), 140 + ((i * 97) % 480), 30 + (i % 7) * 12);
        expect(JSON.stringify(own.preview(s, c))).toBe(JSON.stringify(D.preview(s, c)));
      }
    }
  });
});
