import { describe, expect, it } from 'vitest';
import { forecast } from '../sim/forecast';
import { candidates } from '../sim/players';
import { act, createGame, LESSONS, perimeter, preview, step, type Point, type State } from '../sim/rules';
import { findLoop } from './find';
import { HudState, type Part } from './hud';
import { easyHint, fromThumb, lessonHint, partOf, placeBadge } from './guide';
import { STAGE_ORDER, starsOf } from './stages';
import { createSave } from '../shell/save';
import { packState, saveOptions, unpackState } from './save';
import { titleLines } from './screens';
import { Shouts, type Shout } from './shouts';
import { solveView } from './view';

const draw = (s: State, P: Point[]): void => {
  act(s, { type: 'down', x: P[0]![0], y: P[0]![1] });
  for (const [x, y] of P.slice(1)) act(s, { type: 'move', x, y });
  act(s, { type: 'up' });
};
const run = (s: State, n: number) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...step(s)); return ev; };

describe('shouts', () => {
  const say = (str: string, prio: number, life = 1): Shout => ({ str, prio, life, size: 30, style: 'gold' });
  it('only one thing is said at a time; the more important one wins at once', () => {
    const q = new Shouts();
    q.say(say('small', 1));
    q.say(say('big', 4));
    expect(q.now?.str).toBe('big');
    q.say(say('late small talk', 1));
    expect(q.now?.str).toBe('big');
    for (let i = 0; i < 70; i++) q.update(1 / 60);
    expect(q.now).toBeNull(); // the small talk was dropped, not queued
  });
  it('equal ones wait their turn, and the last one asked for is kept', () => {
    const q = new Shouts();
    for (const x of ['a', 'b', 'c']) q.say(say(x, 2));
    expect(q.now?.str).toBe('a');
    for (let i = 0; i < 32; i++) q.update(1 / 60);
    expect(q.now?.str).toBe('c');
  });
  it('nothing lies on the bubble of the strip', () => {
    const q = new Shouts();
    q.lid = 40;
    q.focus = [500];
    q.say(say('small talk', 1));
    expect(q.now).toBeNull();
    for (const s of [say('a', 2), { ...say('b', 3), plate: true }, { ...say('c', 4), pic: () => undefined }, { ...say('d', 5), y: 120 }]) { q.say(s); expect(q.span![0]).toBeGreaterThanOrEqual(148); }
  });
  it('words keep away from the action and stay on the page', () => {
    for (const H of [549, 666, 830]) for (const f of [120, 250, 400, H - 40]) {
      const q = new Shouts();
      q.H = H;
      q.focus = [f];
      q.say({ ...say('x', 2), pic: () => undefined });
      expect(Math.abs(q.now!.y - f)).toBeGreaterThan(90);
      expect(q.now!.y - 66).toBeGreaterThanOrEqual(100);
      expect(q.now!.y + 66).toBeLessThanOrEqual(H);
    }
  });
});

describe('practice', () => {
  it('the shown loops solve all three lessons', () => {
    for (const H of [549, 666, 830]) {
      const s = createGame(1, 'tut', { W: 375, H });
      for (let i = 0; i < LESSONS.length; i++) {
        expect(s.lesson).toBe(i);
        const hint = lessonHint(s, LESSONS[i]!.loop);
        expect(preview(s, hint).kind).toBe('shot');
        draw(s, hint);
        run(s, 240);
      }
      expect(s.win).toBe(true);
    }
  });
});

describe('the drawn path', () => {
  it('200 shots on a standing herd end where it says, with the multiplier it says', () => {
    let all = 0, pieces = 0;
    for (let seed = 1; all < 200; seed++) {
      const mode = STAGE_ORDER[seed % STAGE_ORDER.length]!;
      const make = (): State => {
        const s = createGame(seed, mode, { W: 375, H: [549, 666, 740][seed % 3]! });
        run(s, 200); // events have come, pieces swing
        // from here on nobody walks, nobody new comes
        s.spawnT = 99; s.evIdx = 99; s.cfg = { ...s.cfg, colorsLater: undefined, goal: undefined, time: 999 };
        for (const w of s.walkers) { w.vx = w.vy = 0; w.par = 0; }
        for (const t of s.thorns) t.vx = t.vy = 0;
        return s;
      };
      const pick = candidates(make()) as unknown as { hull: Point[] }[];
      for (const c of pick.filter((_, i) => i % Math.max(1, Math.floor(pick.length / 8)) === 0).slice(0, 8)) {
        const t = make();
        act(t, { type: 'down', x: c.hull[0]![0], y: c.hull[0]![1] });
        const pv = preview(t, c.hull), f = forecast(t, pv);
        if (!f || t.phase !== 'play') continue;
        // the loop closes: the same creatures as in the preview fly
        t.path = c.hull.slice(); t.len = 200;
        act(t, { type: 'up' });
        const still = new Map(t.walkers.map((w) => [w.id, [w.x, w.y] as const]));
        const lands: Point[] = [];
        let mult = 0;
        for (let i = 0; i < 700 && !mult; i++) {
          for (const w of t.walkers) { const q = still.get(w.id); if (q) [w.x, w.y] = q; w.vx = w.vy = 0; w.dizzy = 9; }
          for (const e of step(t)) { if (e.t === 'land') lands.push([e.x, e.y]); if (e.t === 'volley') mult = e.mult; }
        }
        all++;
        pieces += Number(f.marks.some((m) => m.id < 0));
        expect(f.mult, `${mode} seed ${seed}`).toBe(mult);
        for (const p of f.paths) expect(Math.min(...lands.map((l) => Math.hypot(l[0] - p.end[0], l[1] - p.end[1]))), `${mode} seed ${seed}`).toBeLessThan(1);
      }
    }
    expect(pieces).toBeGreaterThan(40);
  }, 30_000);
});

describe('badge and ghost finger', () => {
  it('the badge avoids the thumb and stays on the page', () => {
    for (const [fx, fy] of [[60, 200], [187, 560], [340, 300]] as Point[]) {
      const loop: Point[] = Array.from({ length: 20 }, (_, i) => [fx + Math.cos(i / 3) * 55 - 30, fy + Math.sin(i / 3) * 55] as Point);
      const [x, y] = placeBadge(loop, [fx, fy], null, 120, 128, 640);
      expect(x - 60).toBeGreaterThanOrEqual(0);
      expect(x + 60).toBeLessThanOrEqual(375);
      expect(Math.abs(x - fx) > 60 || y < fy - 48 || y > fy + 110).toBe(true);
    }
  });
  it('a shown loop starts at its lower right and closes', () => {
    const p = fromThumb([[0, 0], [100, 0], [100, 80], [0, 80]]);
    expect(p[0]).toEqual([100, 80]);
    expect(p.at(-1)).toEqual([100, 80]);
    expect(partOf(p, 1).at(-1)![0]).toBeCloseTo(100);
  });
});

describe('the first shown loop', () => {
  for (const H of [549, 666]) it(`can be copied by a beginner (height ${H})`, () => {
    let found = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = createGame(seed, 'run', { W: 375, H });
      const P = easyHint(s);
      if (!P) continue;
      found++;
      const pv = preview(s, P), f = forecast(s, pv)!;
      expect(pv.kind).toBe('shot');
      expect(pv.odds).toHaveLength(1);
      expect(pv.ids.length).toBeGreaterThanOrEqual(3);
      expect(pv.ids.length).toBeLessThanOrEqual(5);
      expect(perimeter(P)).toBeLessThanOrEqual(320);
      expect(f.pals).toBeGreaterThanOrEqual(1);
      expect(f.paths[0]!.stopped).toBe(false);
    }
    expect(found).toBeGreaterThanOrEqual(55);
  });
});

describe('a damaged save', () => {
  const load = (data: object) => {
    const kv = new Map([['x', '']]);
    const storage = { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => void kv.set(k, v), removeItem: (k: string) => void kv.delete(k) };
    const first = createSave({ ...saveOptions, storage });
    Object.assign(first.data, data);
    first.write();
    return createSave({ ...saveOptions, storage }).data;
  };
  it('loses only the fields of the wrong type', () => {
    const d = load({ best: '900', runs: 4, seen: [], cards: null, music: 0, stages: { s1: { stars: 2, best: 9 }, s2: 'x', s9: { stars: 1, best: 1 } } });
    expect(d).toMatchObject({ best: 0, runs: 4, seen: {}, cards: {}, music: true, stages: { s1: { stars: 2, best: 9 } } });
    expect(Object.keys(d.stages)).toEqual(['s1']);
  });
  it('keeps an interrupted game only when it can be played', () => {
    const s = packState(createGame(1, 'run', { W: 375, H: 666 }));
    expect(load({ open: { core: 'a', s } }).open).not.toBeNull();
    for (const bad of [{ ...s, walkers: {} }, { ...s, mode: 's77' }, { ...s, mode: 'toString' }, null, 7]) expect(load({ open: { core: 'a', s: bad } }).open).toBeNull();
    expect(load({ open: 'yes' }).open).toBeNull();
  });
});

describe('the finale counts its points', () => {
  it('evenly for 1.8 s, with rising clicks, and ends on the score', () => {
    const h = new HudState({}, () => undefined), s = createGame(1, 'run', { W: 375, H: 666 });
    const clicks: number[] = [];
    h.onTick = (n) => clicks.push(n);
    s.score = 10_000;
    h.reset(s);
    h.finale();
    h.fire();
    s.score = 46_000;
    const at: number[] = [];
    for (let i = 1; i <= 120; i++) { h.run(s, 1 / 60); h.update(s, 1 / 60); if (i % 27 === 0) at.push(Math.round(h.shown)); }
    expect(at.slice(0, 4)).toEqual([19_000, 28_000, 37_000, 46_000]);
    expect(h.counting).toBe(0);
    expect([clicks[0], clicks.at(-1)]).toEqual([0, 7]);
    expect(clicks).toEqual([...clicks].sort((a, b) => a - b));
  });
});

describe('the strip', () => {
  it('a new player sees three lanterns as soon as the first one burns', () => {
    const h = new HudState({}, () => undefined), s = createGame(1, 'run', { W: 375, H: 666 });
    h.reset(s);
    tick(h, s, 1);
    expect(h.there.streak).toBe(0);
    s.lamps = 1;
    tick(h, s, 1);
    expect(h.there.streak).toBe(1);
    Object.assign(s, { lamps: 0, fevers: 1, fever: 0 }); // the next row waits for its first light
    tick(h, s, 1);
    expect(h.there.streak).toBe(0);
  });
  const tick = (h: HudState, s: State, seconds: number): void => { for (let i = 0; i < seconds * 60; i++) h.update(s, 1 / 60); };
  it('shows a new player nothing but score and time, then introduces one thing at a time', () => {
    const met: Part[] = [], seen: Partial<Record<Part, boolean>> = {};
    const h = new HudState(seen, (p) => { met.push(p); seen[p] = true; });
    const s = createGame(1, 'run', { W: 375, H: 666 });
    h.reset(s);
    tick(h, s, 1);
    expect(h.there).toEqual({ rope: 0, streak: 0, store: 0 });
    h.streak(1);
    tick(h, s, 1);
    expect(met).toEqual([]); // one good shot is not a streak yet
    s.streak = 2; s.finaleMult = 9; s.ropes = 2;
    h.streak(2); h.store(6, 100, 400); h.rope(100, 400);
    tick(h, s, 1);
    expect(met).toEqual(['streak']);
    expect(h.multShown).toBe(3); // the light has not arrived
    tick(h, s, 2.6);
    expect(met).toEqual(['streak', 'store']);
    tick(h, s, 2.6);
    expect(met).toEqual(['streak', 'store', 'rope']);
    expect(h.multShown).toBe(9);
    tick(h, s, 3);
    expect(h.hello).toBeNull();
  });
  it('later the lantern hangs there from the start, the rest only while it matters', () => {
    const h = new HudState({ rope: true, streak: true, store: true, fever: true }, () => undefined);
    const s = createGame(1, 'run', { W: 375, H: 666 });
    h.reset(s);
    tick(h, s, 2);
    expect(h.there).toEqual({ rope: 0, streak: 0, store: 1 });
    s.ropes = 2;
    tick(h, s, 1);
    expect(h.there.rope).toBe(1);
    const small = h.lantern.k;
    s.finaleMult = 300;
    h.store(297, 100, 300);
    tick(h, s, 3);
    expect(h.lantern.k).toBeGreaterThan(small * 1.4);
  });
});

describe('save', () => {
  it('an interrupted game goes on exactly where it was', () => {
    const s = createGame(7, 'run', { W: 375, H: 666 });
    run(s, 300);
    const loop = findLoop(s, 'shot')!;
    draw(s, loop);
    run(s, 10); // friends are in the air
    const t = unpackState(JSON.parse(JSON.stringify(packState(s))) as State);
    expect(t.flyers.length).toBeGreaterThan(0);
    run(s, 600);
    run(t, 600);
    // `spent` only says that the finger of the last loop is still down
    expect(JSON.stringify({ ...t, spent: true })).toBe(JSON.stringify({ ...s, spent: true }));
  });
  it('stars count the cords that are left', () => {
    const s = createGame(1, 's1');
    expect(starsOf(s)).toBe(0);
    s.win = true;
    expect([0, 2, 3, 4].map((loopsLeft) => starsOf({ ...s, loopsLeft }))).toEqual([1, 1, 2, 3]);
  });
});

describe('layout', () => {
  const rect = (width: number, height: number, top = 0, bottom = 0) => ({ x: 0, y: 0, width, height, dpr: 2, pixelWidth: width * 2, pixelHeight: height * 2, hud: { x: 0, y: top, width, height: height - top - bottom }, view: { width, height, offsetLeft: 0, offsetTop: 0 }, safe: { top, right: 0, bottom, left: 0 } });
  it('the world fills the phone and never leaves the page', () => {
    for (const r of [rect(375, 549), rect(402, 714), rect(440, 796), rect(320, 568), rect(402, 874, 62, 34), rect(480, 700)]) {
      const v = solveView(r);
      expect(v.H).toBeGreaterThanOrEqual(540);
      expect(v.H).toBeLessThanOrEqual(830);
      expect(v.oy).toBeGreaterThanOrEqual(r.hud.y);
      expect(v.oy + v.H * v.k).toBeLessThanOrEqual(r.height + 1);
      expect(v.ox).toBeGreaterThanOrEqual(-0.01);
      expect(v.ox * 2 + 375 * v.k).toBeCloseTo(r.width, 0);
    }
    expect(solveView(rect(375, 549)).k).toBeCloseTo(1);
  });
  it('a running game keeps its world on another screen', () => {
    const v = solveView(rect(375, 549), 700);
    expect(v.H).toBe(700);
    expect(v.oy + 700 * v.k).toBeLessThanOrEqual(550);
  });
  it('the title breaks into two lines', () => {
    expect(titleLines('ぎゅーぽん！')).toEqual(['ぎゅー', 'ぽん！']);
    expect(titleLines('あいう').join('')).toBe('あいう');
  });
});
