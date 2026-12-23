/**
 * rules: the typed door to the rules. core.ts is the design's core.mjs, taken over mechanically
 * by tools/port-core.mjs; nothing here changes a rule.
 */
import * as core from './core.ts';

export type Point = [number, number];
export type Mode = 'tut' | 'run' | 's1' | 's2' | 's3';

export interface Walker {
  id: number;
  /** Kind 0..3. */
  c: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dizzy: number;
  born: number;
  /** Id of the tied bunch it belongs to, 0 = none. */
  bunch: number;
  bunchT: number;
  ax: number;
  ay: number;
  /** 1 while walking in the parade. */
  par: number;
}
export interface Flyer {
  id: number;
  c: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  gen: number;
  vol: number;
  left: number;
  r: number;
  age: number;
  banks: number;
  banked?: boolean;
  big: boolean;
  giant: boolean;
  stuck: boolean;
}
export interface Volley {
  id: number;
  mult: number;
  count: number;
  alive: number;
  recruits: number;
  joins: number;
  banks: number;
  t: number;
  n: number;
  finale: boolean;
}
export interface Thorn { id: number; x: number; y: number; vx: number; vy: number; born: number }
export interface Bell { x: number; y: number; r: number; cool: number; born: number; c: number }
export interface Giant { x: number; y: number; c: number; r: number; hits: number; born: number; last: number }
export interface Goal { type: 'pop' | 'bell' | 'giant' | 'combo'; n: number; mult?: number }
export interface StageConfig {
  time: number;
  loops?: number;
  colors: number;
  colorsLater?: number;
  thorns?: number;
  events: string[];
  goal?: Goal;
  strictGiant?: boolean;
  strictBell?: boolean;
  moveBell?: boolean;
  rope?: number;
}
export interface State {
  seed: number;
  mode: Mode;
  cfg: StageConfig;
  nc: number;
  W: number;
  H: number;
  A: { x0: number; y0: number; x1: number; y1: number };
  herdMax: number;
  reach: number;
  rng: number;
  step: number;
  t: number;
  nextId: number;
  phase: 'play' | 'finale' | 'over';
  win: boolean;
  score: number;
  pops: number;
  joins: number;
  banks: number;
  walkers: Walker[];
  flyers: Flyer[];
  vols: Record<number, Volley>;
  thorns: Thorn[];
  bell: Bell | null;
  giant: Giant | null;
  giants: number;
  bells: number;
  fever: number;
  fevers: number;
  /** Festival, before its first fever: lanterns lit so far, 0..T.firstLamps. */
  lamps: number;
  path: Point[] | null;
  len: number;
  drawing: boolean;
  /** The loop has closed; the finger is still down. */
  spent: boolean;
  pointer: Point | null;
  finaleT: number;
  finaleShot: boolean;
  finaleMult: number;
  bestMult: number;
  loopsLeft: number;
  shots: number;
  ties: number;
  ropes: number;
  ropeT: number;
  good: number;
  streak: number;
  /** Practice only: which lesson, and the pause after a try. */
  lesson?: number;
  tutWait?: number;
  tutOk?: boolean;
  first: boolean;
  spawnT: number;
  ev: Ev[];
}
/** What happened in a step. `t` names it; the other fields depend on it (see core.ts). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface Ev { t: string; [field: string]: any }

export type Command =
  | { type: 'down' | 'move'; x: number; y: number }
  | { type: 'up' }
  | { type: 'restart'; seed?: number; mode?: Mode };

export interface Aim { dx: number; dy: number; cx: number; cy: number }
export type LoopKind = 'none' | 'tickle' | 'shot' | 'bunch' | 'tie' | 'crowd' | 'norope' | 'small' | 'finale';
export interface Preview {
  kind: LoopKind;
  total: number;
  ids: number[];
  odds?: Walker[];
  pushers?: Walker[];
  dirs?: Aim[];
  n?: number;
}
export interface Tuning {
  [name: string]: number;
}

export const DT = core.DT as number;
/** Radius of a creature in the rules. */
export const R = core.R as number;
export const T = core.T as unknown as Tuning & {
  crowd: number; finaleMin: number; finaleWait: number; feverTime: number; firstLamps: number; firstFeverTime: number; charges: number; chargeTime: number; feverCharge: number;
  rescue: number; streakMax: number; streakNeed: number; feverStreak: number; bigN: number; radius: number; radiusBig: number;
  bankMul: number; bankMax: number; joinMul: number; maxRecruits: number; multCap: number; dizzyTime: number; bunchTime: number;
};
export const STAGES = core.STAGES as unknown as Record<Mode, StageConfig>;
export const LESSONS = core.LESSONS as unknown as { need: number; say: string; loop: number[]; who: number[][] }[];
/** Festival ranks: [score, name]. */
export const RANKS = core.RANKS as unknown as [number, string][];
export const CORE_ID = core.CORE_ID as string;
export const createGame = core.createGame as (seed: number, mode: Mode, opts?: { W?: number; H?: number; lesson?: number }) => State;
export const cloneState = core.cloneState as (s: State) => State;
export const act = core.act as (s: State, cmd: Command) => State;
export const step = core.step as (s: State) => Ev[];
export const preview = core.preview as (s: State, path: Point[] | null) => Preview;
export const inPoly = core.inPoly as (x: number, y: number, poly: Point[]) => boolean;
export const goalLeft = core.goalLeft as (s: State) => number;
export const ropeOf = core.ropeOf as (s: State) => number;
export const hasRope = core.hasRope as (s: State) => boolean;
export const rescuing = core.rescuing as (s: State) => boolean;
export const rangeFor = core.rangeFor as (n: number) => number;
export const circle = core.circle as (s: State, x: number, y: number, r: number, n?: number, a0?: number) => Point[];
export const hullAround = core.hullAround as (s: State, members: { x: number; y: number }[], margin?: number) => Point[];
export const perimeter = core.perimeter as (poly: Point[]) => number;
