
/** What a loop is worth: the level, the lift, the まつり floor, the mercy lantern and the smaller finale. */
import { describe, expect, it } from 'vitest';
import { makeBot } from '../src/sim/players';
import { act, circle, createGame, step, T, worth, type Command, type Ev, type Mode, type State } from '../src/sim/rules';

type Bot = { tick(s: State): Command[] };
/** Plays a whole game; `see` gets every step. */
function play(name: string, seed: number, mode: Mode, see: (s: State, ev: Ev[], before: number) => void): State {
  const s = createGame(seed, mode, { W: 375, H: 549 }), bot = makeBot(name, seed * 7 + 3) as Bot;
  while (s.phase !== 'over' && s.step < 60 * 130) {
    for (const c of bot.tick(s)) act(s, c);
    const before = s.score;
    see(s, step(s), before);
  }
  return s;
}

describe('what a loop is worth', () => {
  it('a friend is worth more after every まつり, and never less again', () => {
    for (const seed of [1, 2, 3, 4]) {
      let level = 1;
      const s = play('human', seed, 'run', (s) => { expect(s.level).toBeGreaterThanOrEqual(level); level = s.level; });
      expect(level).toBe(Math.min(T.levelMax, 1 + s.fevers));
      expect(s.fevers).toBeGreaterThan(0);
    }
  });

  it('on a stage the level follows the goal: one step for every quarter', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed < 8; seed++) play('human', seed, 's1', (s) => { if (s.phase === 'play') { seen.add(s.level); expect(s.level).toBeLessThanOrEqual(4); expect(worth(s)).toBe(s.level); } });
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });

  it('every volley of a まつり pops at least sparkMin friends when they are near', () => {
    let small = 0, all = 0, sparks = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let hot = new Set<number>();
      play('slow', seed, 'run', (s, ev) => {
        const now = new Set(Object.values(s.vols).filter((v) => v.hot).map((v) => v.id));
        for (const e of ev) {
          if (e.t === 'spark') sparks++;
          if (e.t === 'volley' && !e.finale && (hot.size || now.size)) { all++; if (e.count < T.sparkMin) small++; }
        }
        hot = now;
      });
    }
    expect(sparks).toBeGreaterThan(3);
    expect(all).toBeGreaterThan(20);
    expect(small / all).toBeLessThan(0.1); // nobody left within reach
  });

  it('after a while without a new lantern any shot brings one', () => {
    const longest: number[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      let shots = 0;
      play('slow', seed, 'run', (s, ev) => {
        for (const e of ev) {
          if (e.t === 'volley' && !e.finale && s.phase === 'play' && s.fever <= 0) { if (s.dry > T.mercy!) shots++; longest.push(s.dry); }
        }
      });
      expect(shots).toBe(0); // no volley ends with the wait still running
    }
    expect(longest.length).toBeGreaterThan(50);
  });

  it('drawing fast does not lift the total faster: the lift counts seconds, not loops', () => {
    const lift = (every: number): number => {
      const s = createGame(5, 'run', { W: 375, H: 549 });
      s.first = false; s.score = 100_000; s.liftAt = 0;
      let got = 0;
      for (let i = 0; i < 60 * 24; i++) {
        s.walkers.forEach((w, k) => { w.bunch = 0; w.bunchT = 0; w.c = k < 5 ? 0 : 1; if (k < 5) { w.x = 100 + k * 9; w.y = 300; } else w.y = 480; });
        if (i % every === 0) { const p = circle(s, 118, 300, 45, 24); act(s, { type: 'down', x: p[0]![0], y: p[0]![1] }); for (const [x, y] of p.slice(1)) act(s, { type: 'move', x, y }); act(s, { type: 'up' }); }
        for (const e of step(s)) if (e.t === 'lift') got += e.pts;
      }
      return got;
    };
    const slow = lift(180), fast = lift(45);
    expect(slow).toBeGreaterThan(10_000);
    expect(fast / slow).toBeLessThan(1.15);
  });

  it('the finale of a stage brings about as much as the stage itself, not more', () => {
    let n = 0;
    for (let seed = 1; seed < 9; seed++) {
      let pre = 0;
      const s = play('human', seed, 's1', (_, ev, before) => { if (ev.some((e) => e.t === 'finaleStart')) pre = before; });
      if (!s.win) continue;
      n++;
      expect((s.score - pre) / s.score).toBeLessThan(0.62);
    }
    expect(n).toBeGreaterThan(4);
  });
});

