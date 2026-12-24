import { describe, expect, it } from 'vitest';
import { WEARS } from '../art/wear';
import { createSave } from '../shell';
import { twistOf } from '../sim/daily';
import { createGame, STAGES } from '../sim/rules';
import { checkDex, credit, dress, dressAll, ITEMS, newDex, nextItem, settle } from './dex';
import { packState, saveOptions, unpackState, type SaveData } from './save';
import { goldAt, isSnow, lentOn } from './season';

const game = (pops: number, fevers = 0, mode: 'run' | 's1' | 'tut' = 'run') => ({ mode, pops, fevers, banks: 1, bells: 2, giants: 1, joins: 3 });
/** Load a save as it was written by version `v`. */
const load = (v: number, data: object): { data: SaveData; loaded: string } => {
  const kv = new Map<string, string>();
  const storage = { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, x: string) => void kv.set(k, x), removeItem: (k: string) => void kv.delete(k) };
  createSave({ ...saveOptions, storage }).write();
  const key = [...kv.keys()][0]!;
  kv.set(key, JSON.stringify({ v, data }));
  return createSave({ ...saveOptions, storage });
};

describe('the presents', () => {
  it('are sixteen, each with a picture', () => {
    expect(ITEMS).toHaveLength(16);
    for (const i of ITEMS) expect(WEARS).toContain(i.id);
  });
  it('the first festival always brings one, however few went pon', () => {
    const d = newDex();
    expect(credit(d, game(12), 5).map((i) => i.id)).toEqual(['hana']);
    expect(d.wear).toEqual(['hana', null, null, null]);
    expect(nextItem(d)).toMatchObject({ item: { id: 'mugi' }, left: 888 });
  });
  it('come by counting over all games, but not by the practice', () => {
    const d = newDex();
    expect(credit(d, game(5000, 0, 'tut'), 5)).toEqual([]);
    expect(credit(d, game(299, 0, 's1'), 5)).toEqual([]);
    expect(nextItem(d)!.left).toBe(1);
    expect(credit(d, game(1301, 1), 12).map((i) => i.id)).toEqual(['hana', 'mugi', 'tongari', 'hoshi', 'santa']);
    expect(d.wear).toEqual(['hana', 'mugi', 'tongari', 'hoshi']);
    expect(settle(d)).toEqual([]);
    credit(d, game(17_200), 5);
    expect(nextItem(d)).toBeNull();
    expect(d.got).toHaveLength(16);
  });
  it('are worn by one or by all, and taken off by the same tap', () => {
    const d = newDex();
    credit(d, game(1000), 5);
    dress(d, 2, 'mugi'); expect(d.wear[2]).toBe('mugi');
    dress(d, 2, 'mugi'); expect(d.wear[2]).toBeNull();
    dress(d, 2, 'ichigo'); expect(d.wear[2]).toBeNull(); // not earned
    dressAll(d, 'hana'); expect(d.wear).toEqual(['hana', 'hana', 'hana', 'hana']);
    dressAll(d, 'hana'); expect(d.wear).toEqual([null, null, null, null]);
  });
  it('a damaged part falls back, what was earned stays', () => {
    const d = checkDex({ wear: ['santa', 7, 'x'], got: ['mugi', 'mugi', 3, 'nothing'], fresh: 'no', c: { pops: '900', bank: -4, fever: 2, gold: NaN } });
    expect(d.got).toEqual(['mugi', 'hoshi']); // hoshi: two fevers were counted
    expect(d.c).toMatchObject({ pops: 0, bank: 0, fever: 2, gold: 0 });
    expect(d.wear).toHaveLength(4);
    expect(d.wear.every((w) => w === null || d.got.includes(w))).toBe(true);
    for (const x of [null, 5, 'a', [], {}]) expect(checkDex(x)).toEqual(newDex());
  });
});

describe('the save of version 2', () => {
  it('keeps everything of version 1 and hands out what those festivals were worth', () => {
    const { data, loaded } = load(1, { best: 62_217, runs: 6, taught: true, cards: { bell: true }, stages: { n1_8: { stars: 2, best: 9 } }, music: false });
    expect(loaded).toBe('migrated');
    expect(data).toMatchObject({ best: 62_217, runs: 6, taught: true, cards: { bell: true }, music: false, stages: { n1_8: { stars: 2 } }, daily: { stamps: 0 } });
    expect(data.dex.c.pops).toBe(2700);
    expect(data.dex.got).toEqual(['hana', 'mugi', 'tongari', 'megane']);
    expect(data.dex.wear).toEqual(['hana', 'mugi', 'tongari', 'megane']);
  });
  it('gives nothing to somebody who never finished a festival', () => {
    expect(load(1, { taught: true }).data.dex).toEqual(newDex());
  });
  it('what was earned but not handed out comes at the next start', () => {
    const c = { ...newDex().c, pops: 1000 };
    const { dex } = load(2, { dex: { wear: [null, null, null, null], got: [], fresh: [], c } }).data;
    expect(dex.got).toEqual(['hana', 'mugi']);
    expect(dex.fresh).toEqual(['hana', 'mugi']);
    expect(nextItem(dex)!.left).toBe(600);
  });
  it('a damaged festival of the day starts again, the seals stay', () => {
    expect(load(2, { daily: { day: 7, best: -1, stamps: 4, last: 'yesterday' } }).data.daily).toEqual({ day: '', best: 0, stamps: 4, last: '' });
  });
  it('an interrupted festival of a day keeps its twist', () => {
    const day = [2027, 1, 7] as const, s = createGame(5, 'run', { W: 375, H: 600, cfg: twistOf(day).cfg });
    expect(unpackState(packState(s), '2027-01-07').cfg).toEqual(s.cfg);
    expect(unpackState(packState(s)).cfg).toBe(STAGES.run);
  });
});

describe('small surprises', () => {
  it('snow falls on three nights only', () => {
    expect([22, 23, 24, 25, 26].map((d) => isSnow([2026, 12, d]))).toEqual([false, true, true, true, false]);
    expect(lentOn([2027, 1, 24])).toBeNull();
  });
  it('the golden friend comes in about one festival of five, before the last half minute', () => {
    const at = Array.from({ length: 5000 }, (_, i) => goldAt(i * 7919)).filter((t): t is number => t !== null);
    expect(at.length / 5000).toBeGreaterThan(0.17);
    expect(at.length / 5000).toBeLessThan(0.23);
    expect(Math.min(...at)).toBeGreaterThanOrEqual(25);
    expect(Math.max(...at)).toBeLessThan(60);
  });
});

