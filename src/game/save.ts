import type { SaveOptions } from '../shell';
import type { Seen } from './hud';
import { STAGES, type Mode, type State } from '../sim/rules';

export interface StageRecord {
  /** 0 = not cleared yet. */
  stars: number;
  best: number;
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
  stages: Partial<Record<Mode, StageRecord>>;
  /** Separate switches of the menu. */
  music: boolean;
  effects: boolean;
  /** A game that was interrupted. `core`: the rules it was played with. */
  open: { core: string; s: State } | null;
}

export const saveOptions: SaveOptions<SaveData> = {
  version: 1,
  defaults: () => ({ best: 0, runs: 0, taught: false, good: 0, seen: {}, stages: {}, music: true, effects: true, open: null }),
  migrations: {},
};

/** Plain data of a running game, without the finger. */
export function packState(s: State): State {
  return { ...s, path: null, len: 0, drawing: false, spent: false, pointer: null, ev: [] };
}
/** `cfg` comes from the rules again: other code compares against them. */
export function unpackState(s: State): State {
  return { ...(JSON.parse(JSON.stringify(s)) as State), cfg: STAGES[s.mode] };
}

/** Stars of a cleared stage: loops left over. */
export const starsOf = (s: State): number => (s.win ? 1 + Number(s.loopsLeft >= 3) + Number(s.loopsLeft >= 4) : 0);
