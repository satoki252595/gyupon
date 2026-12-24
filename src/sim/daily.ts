/**
 * daily: 「きょうの まつり」. One festival per calendar day with one small twist, the same field all
 * day. Pure: the caller says which day it is, as [year, month, day] of the player's own calendar.
 */
import type { StageConfig } from './rules.ts';

export type Day = readonly [number, number, number];
export interface Twist {
  id: 'giant' | 'gate' | 'chestnut';
  name: string;
  /** One line that says what is different. */
  line: string;
  cfg: Partial<StageConfig>;
}
export const TWISTS: readonly Twist[] = [
  { id: 'giant', name: 'おおものまつり', line: 'おおものが 3かい くるよ', cfg: { events: ['giant', 'parade', 'giant', 'giant'] } },
  { id: 'gate', name: 'とりいまつり', line: 'とりいを くぐると ×2', cfg: { pieces: [{ t: 'gate', u: 0.3, v: 0.3, c: -1 }, { t: 'gate', u: 0.7, v: 0.65, c: -1 }] } },
  { id: 'chestnut', name: 'いがぐりまつり', line: 'いがぐりが いっぱい', cfg: { thorns: 7 } },
];

/** Days since 1970, counted on the calendar: no clock change can skip or repeat one. */
export function dayNumber([y, m, d]: Day): number {
  // the year is taken to begin in March, so that the leap day comes last
  const a = m > 2 ? y : y - 1, era = Math.floor(a / 400), yoe = a - era * 400;
  const doy = Math.floor((153 * (m > 2 ? m - 3 : m + 9) + 2) / 5) + d - 1;
  return era * 146_097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719_468;
}
export const dayKey = ([y, m, d]: Day): string => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export function parseDay(key: unknown): Day | null {
  const m = typeof key === 'string' ? /^(\d{4})-(\d\d)-(\d\d)$/.exec(key) : null;
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
export const daySeed = ([y, m, d]: Day): number => y * 10_000 + m * 100 + d;
export const twistOf = (day: Day): Twist => TWISTS[dayNumber(day) % TWISTS.length]!;
