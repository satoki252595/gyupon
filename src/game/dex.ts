/**
 * dex: 「おみやげ」, the presents of the festival. Every friend that goes ぽん counts, over all games;
 * sixteen presents come one after the other, each a thing to wear. Nothing is random, nothing is
 * lost by staying away. Pure: the page says which day it is.
 */
import type { State } from '../sim/rules';

/** Counted over all games, credited with each result. */
export interface Counts { pops: number; bank: number; fever: number; bell: number; giant: number; join: number; gold: number; runs: number; december: number }
export interface Dex {
  /** What each of the four wears. */
  wear: (string | null)[];
  got: string[];
  /** Got, but not looked at yet. */
  fresh: string[];
  c: Counts;
}
export interface Item {
  id: string;
  name: string;
  /** How it is earned, in one line. */
  how: string;
  /** Friends to pop, for the fourteen that come by counting. */
  pops?: number;
  done: (c: Counts) => boolean;
}
const byPops = (id: string, name: string, pops: number): Item => ({ id, name, how: `ぽん ${pops.toLocaleString('en-US')}で もらえる`, pops, done: (c) => c.pops >= pops });

export const ITEMS: readonly Item[] = [
  // the first festival always brings one, however it went
  { ...byPops('hana', 'はなかざり', 300), how: 'はじめての まつりで もらえる', done: (c) => c.pops >= 300 || c.runs > 0 },
  byPops('mugi', 'むぎわらぼうし', 900), byPops('tongari', 'とんがりぼうし', 1600), byPops('megane', 'まるめがね', 2400),
  byPops('neko', 'ねこみみ', 3300), byPops('tai', 'ちょうネクタイ', 4300), byPops('usa', 'うさみみ', 5400), byPops('maf', 'マフラー', 6600),
  byPops('futaba', 'ふたば', 8000), byPops('hoshime', 'ほしめがね', 9500), byPops('kinoko', 'きのこぼうし', 11_200), byPops('mizutama', 'みずたまスカーフ', 13_000),
  byPops('ichigo', 'いちごぼうし', 15_000), byPops('hiyoko', 'ひよこ', 17_200),
  { id: 'hoshi', name: 'ほしかざり', how: '「まつりだ！」で もらえる', done: (c) => c.fever > 0 },
  { id: 'santa', name: 'サンタぼうし', how: '12がつの まつりで もらえる', done: (c) => c.december > 0 },
];
export const itemOf = (id: string | null | undefined): Item | undefined => ITEMS.find((i) => i.id === id);

const COUNTS: Counts = { pops: 0, bank: 0, fever: 0, bell: 0, giant: 0, join: 0, gold: 0, runs: 0, december: 0 };
export const newDex = (): Dex => ({ wear: [null, null, null, null], got: [], fresh: [], c: { ...COUNTS } });

/** Whatever was stored, made whole: wrong parts are left out, what was earned stays. */
export function checkDex(x: unknown): Dex {
  const d = newDex(), o = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof Dex, unknown>>;
  const c = (o.c && typeof o.c === 'object' ? o.c : {}) as Record<string, unknown>;
  for (const k of Object.keys(COUNTS) as (keyof Counts)[]) { const v = c[k]; if (typeof v === 'number' && Number.isFinite(v) && v > 0) d.c[k] = Math.floor(v); }
  const known = (l: unknown): string[] => (Array.isArray(l) ? [...new Set(l.filter((i): i is string => typeof i === 'string' && !!itemOf(i)))] : []);
  d.got = known(o.got);
  d.fresh = known(o.fresh).filter((i) => d.got.includes(i));
  if (Array.isArray(o.wear)) d.wear = d.wear.map((_, i) => { const w: unknown = (o.wear as unknown[])[i]; return typeof w === 'string' && d.got.includes(w) ? w : null; });
  settle(d);
  return d;
}

/** Hand out what the counters have earned. A new present goes to the first friend who has none. */
export function settle(d: Dex): Item[] {
  const now = ITEMS.filter((i) => !d.got.includes(i.id) && i.done(d.c));
  for (const { id } of now) {
    d.got.push(id); d.fresh.push(id);
    const bare = d.wear.indexOf(null);
    if (bare >= 0) d.wear[bare] = id;
  }
  return now;
}

/** A game is over: count it, and say what it brought. */
export function credit(d: Dex, s: Pick<State, 'mode' | 'pops' | 'banks' | 'fevers' | 'bells' | 'giants' | 'joins'>, month: number, gold = false): Item[] {
  if (s.mode === 'tut') return [];
  const { c } = d;
  c.pops += s.pops; c.bank += s.banks; c.fever += s.fevers; c.bell += s.bells; c.giant += s.giants; c.join += s.joins;
  if (gold) c.gold++;
  if (s.mode === 'run') { c.runs++; if (month === 12) c.december++; }
  return settle(d);
}

/** The next present that comes by counting: which, how many friends are missing, and how far along. */
export function nextItem(d: Dex): { item: Item; left: number; part: number } | null {
  const i = ITEMS.findIndex((x) => x.pops && !d.got.includes(x.id)), item = ITEMS[i];
  if (!item) return null;
  const from = i ? ITEMS[i - 1]!.pops! : 0, to = item.pops!;
  return { item, left: Math.max(1, to - d.c.pops), part: Math.max(0, Math.min(1, (d.c.pops - from) / (to - from))) };
}

/** Put it on friend `sp`, or take it off when that friend wears it. Several may wear the same. */
export function dress(d: Dex, sp: number, id: string): void {
  if (d.got.includes(id)) d.wear[sp] = d.wear[sp] === id ? null : id;
}
/** All four wear it; when they do already, all take it off. */
export function dressAll(d: Dex, id: string): void {
  if (d.got.includes(id)) d.wear.fill(d.wear.every((w) => w === id) ? null : id);
}
