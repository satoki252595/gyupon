import type { SaveOptions } from '../shell';
import type { Seen } from './hud';
import type { Told } from './words';
import { parseDay, twistOf } from '../sim/daily';
import { STAGES, type Mode, type State } from '../sim/rules';
import { checkDex, newDex, type Dex } from './dex';

export interface StageRecord {
  /** 0 = not cleared yet. */
  stars: number;
  best: number;
  /** Losses since it was last cleared. */
  lost?: number;
  /** Its card was shown. */
  met?: boolean;
}
export interface SaveData {
  /** Best festival score. */
  best: number;
  runs: number;
  /** The three guided steps were done (or skipped). */
  taught: boolean;
  /** Shots that caught a friend, over all games: help stops after three. */
  good: number;
  /** Which parts of the strip have introduced themselves. */
  seen: Seen;
  /** Cards that were shown in full: each explains itself once. */
  cards: Told;
  /** How often a stroke pushed a card (or the card of a stage) away unread. */
  cuts: Record<string, number>;
  stages: Partial<Record<Mode, StageRecord>>;
  /** Separate switches of the menu. */
  music: boolean;
  effects: boolean;
  /** A game that was interrupted. `core`: the rules it was played with. */
  open: { core: string; s: State; /** The day, when it was the festival of a day. */ day?: string } | null;
  dex: Dex;
  daily: Daily;
}
/** 「きょうの まつり」: the best of one day, and how many days were played to the end. */
export interface Daily { day: string; best: number; stamps: number; last: string }

export const saveOptions: SaveOptions<SaveData> = {
  version: 2,
  defaults: () => ({ best: 0, runs: 0, taught: false, good: 0, seen: {}, cards: {}, cuts: {}, stages: {}, music: true, effects: true, open: null, dex: newDex(), daily: { day: '', best: 0, stamps: 0, last: '' } }),
  migrations: {
    // version 2 brought the presents: friends were not counted before, a festival has about 450
    1: (d) => { const runs = typeof d.runs === 'number' && d.runs > 0 ? d.runs : 0; return { ...d, dex: { ...newDex(), c: { ...newDex().c, pops: runs * 450, runs } } }; },
  },
  check: (d) => {
    if (!playable(d.open)) d.open = null;
    d.dex = checkDex(d.dex);
    for (const [k, n] of Object.entries(d.cuts)) if (!Number.isFinite(n)) delete d.cuts[k];
    const day = d.daily as Partial<Record<keyof Daily, unknown>>, num = (x: unknown): number => (typeof x === 'number' && x > 0 && Number.isFinite(x) ? Math.floor(x) : 0);
    d.daily = { day: parseDay(day.day) ? String(day.day) : '', best: num(day.best), stamps: num(day.stamps), last: parseDay(day.last) ? String(day.last) : '' };
    for (const [m, r] of Object.entries(d.stages)) if (!STAGES[m as Mode] || !Number.isFinite(r?.stars) || !Number.isFinite(r?.best)) delete d.stages[m as Mode];
    return d;
  },
};

/** An interrupted game that can be gone on with. */
function playable(o: unknown): boolean {
  const { core, s } = (o ?? {}) as { core?: unknown; s?: Partial<State> | null };
  return typeof core === 'string' && !!s && typeof s === 'object' && Array.isArray(s.walkers) && Array.isArray(s.flyers) && Array.isArray(s.thorns)
    && typeof s.mode === 'string' && Object.hasOwn(STAGES, s.mode) && Number.isFinite(s.t) && Number.isFinite(s.score) && Number.isFinite(s.H);
}

/** Plain data of a running game, without the finger. */
export function packState(s: State): State {
  return { ...s, path: null, len: 0, drawing: false, spent: false, pointer: null, ev: [] };
}
/** `cfg` comes from the rules again: other code compares against them. A day brings its twist. */
export function unpackState(s: State, day?: string): State {
  const d = parseDay(day);
  return { ...(JSON.parse(JSON.stringify(s)) as State), cfg: d ? { ...STAGES[s.mode], ...twistOf(d).cfg } : STAGES[s.mode] };
}
