/**
 * rules: the typed door to the rules. core.ts is the design's core.mjs, taken over mechanically
 * by tools/port-core.mjs; nothing here changes a rule.
 */
import * as core from './core.ts';

export type Point = [number, number];
type Pos = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type NightMode = `n${1 | 2 | 3}_${Pos}`;
export type StageMode = 's1' | 's2' | 's3' | NightMode;
export type Mode = 'tut' | 'run' | StageMode;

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
  /** A spark of a まつり: it has landed and goes on from friend to friend, so many more. */
  landed?: boolean;
  spark?: number;
  /** Touched a wall or a drum. */
  bounced?: boolean;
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
  /** Points it has brought. */
  pts: number;
  /** Launched during a まつり. */
  hot?: boolean;
}
export interface Thorn { id: number; x: number; y: number; vx: number; vy: number; born: number }
export interface Bell { x: number; y: number; r: number; cool: number; born: number; c: number }
export interface Giant { x: number; y: number; c: number; r: number; hits: number; born: number; last: number }
export type PropGoal = 'balloon' | 'drum' | 'gate' | 'wake' | 'light' | 'carry' | 'boss' | 'parade' | 'gang' | 'twin' | 'smash';
export interface Goal { type: 'pop' | 'bell' | 'giant' | 'combo' | 'bank' | PropGoal; n: number; mult?: number }
export type PieceKind = 'balloon' | 'drum' | 'gate' | 'sleeper' | 'lantern' | 'mikoshi' | 'shrine' | 'boss';
export type BossNeed = 'colour' | 'bounce' | 'pal';
/** A piece on the board. */
export interface Prop {
  id: number;
  t: PieceKind;
  x: number;
  y: number;
  r: number;
  /** Colour it belongs to, -1 = any. */
  c: number;
  /** Direction of a gate's opening. */
  a: number;
  hp: number;
  need: BossNeed | null;
  sway: number;
  /** Seconds until it is back; > 0 = not there. */
  off: number;
  phase: number;
}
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
  // night stages (stages.ts, data)
  night?: number;
  pos?: number;
  name?: string;
  line?: string;
  card?: [string, string];
  pieces?: { t: PieceKind; u: number; v: number; c?: number; need?: BossNeed }[];
  /** Ropes left for two and three stars. */
  stars?: [number, number];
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
  /** Guests that have come so far. */
  evIdx: number;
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
  /** How long this fever lasts. */
  feverLen: number;
  fevers: number;
  props: Prop[];
  prog: Record<PropGoal, number>;
  /** Ropes given as a help after losses (set by the page). */
  bonus?: number;
  /** Festival lanterns lit so far, 0..lampsNeeded(s). */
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
  /** What a friend is worth: rises with every まつり, in a stage with every quarter of the goal. */
  level: number;
  /** Points of all shots so far: they make the last loop strong. */
  stored: number;
  /** Seconds without a new lantern. */
  dry: number;
  /** Loops in a row that did not fly (festival). */
  missed: number;
  liftAt: number;
  finaleBase: number;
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
  crowd: number; crowdRun: number; sparkMin: number; levelMax: number; feverMul: number; finaleMin: number; finaleWait: number; firstLamps: number; charges: number; chargeTime: number; feverCharge: number;
  rescue: number; streakMax: number; streakNeed: number; feverStreak: number; bigN: number; radius: number; radiusBig: number;
  bankMul: number; bankMax: number; joinMul: number; maxRecruits: number; multCap: number; dizzyTime: number; bunchTime: number;
};
export const PIECE = core.PIECE as unknown as Record<PieceKind, { r: number; blast?: number }>;
export const STAGES = core.STAGES as unknown as Record<Mode, StageConfig>;
export const LESSONS = core.LESSONS as unknown as { need: number; say: string; loop: number[]; who: number[][] }[];
/** Festival ranks: [score, name]. */
export const RANKS = core.RANKS as unknown as [number, string][];
export const CORE_ID = core.CORE_ID as string;
export const createGame = core.createGame as (seed: number, mode: Mode, opts?: { W?: number; H?: number; lesson?: number; cfg?: Partial<StageConfig>; /** The very first festival of a player. */ fresh?: boolean }) => State;
export const cloneState = core.cloneState as (s: State) => State;
export const act = core.act as (s: State, cmd: Command) => State;
export const step = core.step as (s: State) => Ev[];
export const preview = core.preview as (s: State, path: Point[] | null) => Preview;
export const inPoly = core.inPoly as (x: number, y: number, poly: Point[]) => boolean;
export const goalValue = core.goalValue as (s: State) => number;
/** Lanterns the next fever needs, or that brought the running one. */
export const lampsNeeded = core.lampsNeeded as (s: State) => number;
export interface Flight { state: State; mult: number; pops: number; score: number; paths: { id: number; c: number; pts: Point[] }[]; events: Ev[] }
/** What a previewed shot does while the herd stands still, through the real physics. */
export const flight = core.flight as (s: State, pv: Preview, record: true) => Flight;
export const goalLeft = core.goalLeft as (s: State) => number;
export const ropeOf = core.ropeOf as (s: State) => number;
/** What a friend is worth now, before the multiplier of the shot. */
export const worth = core.worth as (s: State) => number;
export const hasRope = core.hasRope as (s: State) => boolean;
export const rescuing = core.rescuing as (s: State) => boolean;
export const rangeFor = core.rangeFor as (n: number) => number;
export const circle = core.circle as (s: State, x: number, y: number, r: number, n?: number, a0?: number) => Point[];
export const hullAround = core.hullAround as (s: State, members: { x: number; y: number }[], margin?: number) => Point[];
export const perimeter = core.perimeter as (poly: Point[]) => number;
