/**
 * bots: what tools/bots/run.mjs plays. Export `policies` and `playOne`; everything else here
 * belongs to the demo and is replaced with the game.
 *
 * `playOne` must be a pure function of its arguments: the runner spreads games over processes
 * and checks that the split does not change the result. Return plain numbers (or booleans) only.
 */
import { createDemo, FIELD_W, step, type Command, type DemoState } from './demo.ts';
import { rngNext, rngState, type RngState } from './rng.ts';

export type Metrics = Record<string, number>;

type Policy = (s: DemoState, r: RngState) => Command[];

const policies_: Record<string, Policy> = {
  /** Does nothing: the floor every other number is compared with. */
  idle: () => [],
  /** Taps anywhere, three times a second. */
  random: (s, r) => (s.tick % 20 === 0 ? [{ t: 'tap', x: rngNext(r) * FIELD_W, y: rngNext(r) * s.h }] : []),
  /** Taps the lowest ball twice a second, with a reaction delay and a finger's inaccuracy. */
  casual: (s, r) => {
    if (s.tick % 30 !== 0) return [];
    const b = s.balls.reduce((a, c) => (c.y > a.y ? c : a));
    return [{ t: 'tap', x: b.x - b.vx * 0.1 + (rngNext(r) - 0.5) * 24, y: b.y - b.vy * 0.1 + (rngNext(r) - 0.5) * 24 }];
  },
};

export const policies: string[] = Object.keys(policies_);

const SECONDS = 20;

export function playOne(policy: string, stage: number, seed: number): Metrics {
  const p = policies_[policy];
  if (!p) throw new Error(`no such policy: ${policy}`);
  const s = createDemo(seed, stage);
  const r = rngState(seed ^ 0x5bd1e995);
  let bestChain = 0;
  let hot = 0;
  let energy = 0;
  for (let i = 0; i < SECONDS * 60; i++) {
    step(s, p(s, r));
    bestChain = Math.max(bestChain, s.chain);
    if (s.heat > 0.6) hot++;
  }
  for (const b of s.balls) energy += Math.hypot(b.vx, b.vy) / s.balls.length;
  return { pops: s.pops, bestChain, hotShare: hot / (SECONDS * 60), meanSpeed: energy };
}
