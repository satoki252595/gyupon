/** stages: the path of the stages, in the order they are played, and what opens the next one. */
import { STAGES, type State, type StageMode } from '../sim/rules';
import type { SaveData, StageRecord } from './save';

export const STAGE_ORDER = (Object.keys(STAGES) as (keyof typeof STAGES)[]).filter((m): m is StageMode => m !== 'tut' && m !== 'run');
export const NIGHTS = ['はじまりの みち', 'ゆうまぐれの よる', 'はなびの よる', 'おつきみの よる'] as const;
const FIRST: Record<string, { name: string; line: string; title: string; tip: string }> = {
  s1: { name: 'その1', line: '110ひき ぽん！', title: 'なかまに ぶつけよう！', tip: 'おなじ いろに ぶつけよう' },
  s2: { name: 'その2', line: 'すずを 3かい！', title: 'すずを ならそう！', tip: 'すずと おなじ いろを ぶつけよう' },
  s3: { name: 'その3', line: 'おおもの 4ひき！', title: 'おおものを とばそう！', tip: 'おおものと おなじ いろを ぶつけよう' },
};

export const isStage = (m: string): m is StageMode => m !== 'tut' && m !== 'run';
export const isBoss = (m: StageMode): boolean => STAGES[m].pos === 8;
export const nightOf = (m: StageMode): number => STAGES[m].night ?? 0;
export const nameOf = (m: StageMode): string => FIRST[m]?.name ?? STAGES[m].name!;
export const lineOf = (m: StageMode): string => FIRST[m]?.line ?? STAGES[m].line!;
export const titleOf = (m: StageMode): string => FIRST[m]?.title ?? STAGES[m].card![0];
/** One line of advice, also shown after a loss. */
export const tipOf = (m: StageMode): string => FIRST[m]?.tip ?? STAGES[m].card![1];
/** Ropes left for two and three stars. */
export const starRopes = (m: StageMode): [number, number] => STAGES[m].stars ?? [3, 4];
export const starsOf = (s: State): number => {
  if (!s.win) return 0;
  const [two, three] = starRopes(s.mode as StageMode), left = s.loopsLeft - (s.bonus ?? 0);
  return 1 + Number(left >= two) + Number(left >= three);
};

export const after = (m: StageMode): StageMode | null => STAGE_ORDER[STAGE_ORDER.indexOf(m) + 1] ?? null;
/** So many losses open the next stage anyway. */
export const PASS_AFTER = 6;
const passed = (r?: StageRecord): boolean => !!r && (r.stars > 0 || (r.lost ?? 0) >= PASS_AFTER);
export function isOpen(d: Pick<SaveData, 'stages'>, m: StageMode): boolean {
  const i = STAGE_ORDER.indexOf(m);
  return i === 0 || !!d.stages[m]?.stars || passed(d.stages[STAGE_ORDER[i - 1]!]);
}
/** Ropes given after losses on one stage. */
export const helpRopes = (lost = 0): number => (lost >= 4 ? 8 : lost >= 2 ? 4 : 0);
/** The stage to try next: the first open one without a star, or null when all are cleared. */
export function nextStage(d: Pick<SaveData, 'stages'>): StageMode | null {
  const open = STAGE_ORDER.filter((m) => isOpen(d, m) && !d.stages[m]?.stars);
  // whoever was let through goes on; the one left open waits on the path
  return open.at(-1) ?? null;
}
export const starSum = (d: Pick<SaveData, 'stages'>): number => STAGE_ORDER.reduce((n, m) => n + (d.stages[m]?.stars ?? 0), 0);
