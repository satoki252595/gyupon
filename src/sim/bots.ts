/**
 * bots: what tools/bots/run.mjs plays. The players themselves are the design's bots.mjs
 * (players.ts, taken over by tools/port-core.mjs); here only the numbers for the gates.
 *
 * `playOne` is a pure function of its arguments: the runner spreads games over processes.
 * `stage`: 0 = the festival run, 1..3 = the stages; add 10 for a world 666 high (a 402x714
 * phone), 20 for 678 (440x796). Without it the world is 549 high (375x549).
 */
import type { Mode } from './rules.ts';
import * as players from './players.ts';

export type Metrics = Record<string, number>;

export const policies: string[] = ['idle', 'random', 'mash', 'gesture', 'rhythm', 'giantloop', 'giantfast', 'densest', 'maxn', 'nearest', 'greedy', 'planner', 'bank', 'nobank', 'setup', 'human', 'h_maxn', 'h_near', 'h_mindless'];
const MODES: Mode[] = ['run', 's1', 's2', 's3'];
export const HEIGHTS = [549, 666, 678] as const;

interface Played {
  score: number; win: boolean; dur: number; pops: number; first5: number | null; dead: number; gap: number; fevers: number;
  bigIsFinale: boolean; finaleMult: number; bestMult: number; giants: number; bells: number; finale: number; loops: number;
  kinds: Record<string, number>; banks: number; joins: number; left: number; vols: { mult: number; finale: boolean }[];
}
const play = players.play as (name: string, seed: number, mode: string, opts: object) => Played;

export function playOne(policy: string, stage: number, seed: number): Metrics {
  const mode = MODES[stage % 10];
  const H = HEIGHTS[Math.floor(stage / 10)];
  if (!policies.includes(policy) || !mode || !H) throw new Error(`no such game: ${policy}, stage ${stage}`);
  const r = play(policy, seed, mode, { W: 375, H });
  const k = r.kinds;
  const loops = Math.max(1, r.loops);
  return {
    score: r.score, win: Number(r.win), seconds: r.dur, pops: r.pops, first5: r.first5 ?? 999, first5in8: Number(r.first5 !== null && r.first5 <= 8),
    dead: r.dead, gap: r.gap, fevers: r.fevers, bigIsFinale: Number(r.bigIsFinale), finaleMult: r.finaleMult, bestMult: r.bestMult,
    giants: r.giants, bells: r.bells, finale: r.finale, loops: r.loops, banks: r.banks, joins: r.joins, left: r.left,
    shotShare: (k.shot ?? 0) / loops, scoldShare: ((k.tie ?? 0) + (k.crowd ?? 0)) / loops,
    topShare: r.vols.filter((v) => !v.finale && v.mult >= 256).length / Math.max(1, r.vols.length),
  };
}
