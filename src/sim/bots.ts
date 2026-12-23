/**
 * bots: what tools/bots/run.mjs plays. The players themselves are the design's bots.mjs
 * (players.ts, taken over by tools/port-core.mjs); here only the numbers for the gates.
 *
 * `playOne` is a pure function of its arguments: the runner spreads games over processes.
 * `stage`: 0 = the festival run, 1..3 = the stages; add 10 for a world 666 high (a 402x714
 * phone), 20 for 678 (440x796). Without it the world is 549 high (375x549).
 */
import type { Mode, StageConfig } from './rules.ts';
import * as players from './players.ts';
import { act, createGame, DT, hasRope, step, type Command } from './rules.ts';

export type Metrics = Record<string, number>;

export const policies: string[] = ['idle', 'random', 'mash', 'gesture', 'rhythm', 'giantloop', 'giantfast', 'densest', 'maxn', 'nearest', 'greedy', 'planner', 'bank', 'nobank', 'setup', 'human', 'h_maxn', 'h_near', 'h_mindless'];
policies.push('human_watched', 'human_idle');
const MODES: Mode[] = ['run', 's1', 's2', 's3'];
export const HEIGHTS = [549, 666, 678] as const;

interface Played {
  score: number; win: boolean; dur: number; pops: number; first5: number | null; dead: number; gap: number; fevers: number;
  bigIsFinale: boolean; finaleMult: number; bestMult: number; giants: number; bells: number; finale: number; loops: number;
  tiers: number[]; kinds: Record<string, number>; banks: number; joins: number; left: number; vols: { mult: number; finale: boolean }[];
}
const play = players.play as (name: string, seed: number, mode: string, opts: object) => Played;

/** `cfg`: the twist of a day (daily.ts). */
export function playOne(policy: string, stage: number, seed: number, cfg?: Partial<StageConfig>): Metrics {
  const mode = MODES[stage % 10];
  const H = HEIGHTS[Math.floor(stage / 10)];
  if (!policies.includes(policy) || !mode || !H) throw new Error(`no such game: ${policy}, stage ${stage}`);
  if (policy === 'human_watched' || policy === 'human_idle') return watch(seed, mode, H, policy === 'human_idle', cfg);
  const r = play(policy, seed, mode, { W: 375, H, cfg });
  const k = r.kinds;
  const loops = Math.max(1, r.loops);
  return {
    score: r.score, win: Number(r.win), seconds: r.dur, pops: r.pops, first5: r.first5 ?? 999, first5in8: Number(r.first5 !== null && r.first5 <= 8),
    dead: r.dead, gap: r.gap, fevers: r.fevers, bigIsFinale: Number(r.bigIsFinale), finaleMult: r.finaleMult, bestMult: r.bestMult,
    giants: r.giants, bells: r.bells, finale: r.finale, loops: r.loops, banks: r.banks, joins: r.joins, left: r.left,
    shotShare: (k.shot ?? 0) / loops, scoldShare: ((k.tie ?? 0) + (k.crowd ?? 0)) / loops,
    topShare: r.tiers[3]! / Math.max(1, r.tiers[1]! + r.tiers[2]! + r.tiers[3]!), top: r.tiers[3]!, shots: r.tiers[1]! + r.tiers[2]! + r.tiers[3]!,
  };
}

/** The noisy human with a stopwatch: waits, quiet stretches while playing, worth of the last loop. */
function watch(seed: number, mode: Mode, H: number, idleFinale: boolean, cfg?: Partial<StageConfig>): Metrics {
  const s = createGame(seed, mode, { W: 375, H, cfg });
  const bot = players.makeBot('human', seed * 7 + 3) as { tick(s: unknown): Command[] };
  let ropeWait = 0, quiet = 0, still = 0, evAt = 0, at = 0, last = 0, before = 0, fevers = 0;
  while (s.phase !== 'over' && s.step < 60 * 130) {
    const playing = s.phase === 'play';
    if (playing || !idleFinale) for (const c of bot.tick(s)) act(s, c);
    else if (s.drawing) act(s, { type: 'down', x: 0, y: 0 }), act(s, { type: 'up' });
    if (playing && !hasRope(s) && !s.flyers.length) ropeWait += DT;
    for (const e of step(s)) {
      if (e.t === 'finaleStart') before = s.score;
      if (e.t === 'fever') fevers++;
      if (e.t !== 'spawn' && playing) { quiet = Math.max(quiet, s.t - evAt); evAt = s.t; }
    }
    if (s.score !== last) { if (playing) still = Math.max(still, s.t - at); last = s.score; at = s.t; }
  }
  return { ropeWait, quiet, still, fevers, finalePts: s.score - before, score: s.score };
}
