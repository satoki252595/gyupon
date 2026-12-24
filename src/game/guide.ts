/**
 * guide: everything that explains a loop. The flight path while the finger draws, the badge above
 * the loop, the small drawings on the cards, and the ghost finger.
 */
import { CAST } from '../art/cast';
import { drawRope, heartPath } from '../art/effects';
import { bunchCandidates, candidates, estimate } from '../sim/players';
import { progress } from '../sim/stage-players';
import { forecast, STEP, type Forecast } from '../sim/forecast';
import { cloneState, hullAround, perimeter, PIECE, preview, T, type Point, type Preview, type State } from '../sim/rules';
import { sign } from './board';
import type { Art } from './view';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function trace(ctx: Ctx, P: readonly Point[]): void {
  ctx.beginPath();
  for (let i = 0; i < P.length; i++) ctx.lineTo(P[i]![0], P[i]![1]);
}

/** The path of the shot: a solid ribbon with running arrows and a target at its end. */
export function drawPath(ctx: Ctx, fc: Forecast, t: number): void {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const p of fc.paths) {
    if (p.pts.length < 2) continue;
    trace(ctx, p.pts);
    ctx.strokeStyle = 'rgba(36,8,58,.9)'; ctx.lineWidth = 15; ctx.stroke();
    ctx.strokeStyle = '#fff6c0'; ctx.lineWidth = 10; ctx.stroke();
    ctx.strokeStyle = CAST[p.c]!.b; ctx.lineWidth = 6.5; ctx.stroke();
    // arrows run along the ribbon
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.beginPath();
    const gap = 30 / STEP;
    for (let q = (t * 110 / STEP) % gap; q < p.pts.length - 2; q += gap) {
      const i = Math.floor(q);
      const a = p.pts[i]!, b = p.pts[i + 1]!;
      const dx = (b[0] - a[0]) / STEP, dy = (b[1] - a[1]) / STEP;
      if (Math.abs(dx) + Math.abs(dy) < 0.5) continue;
      const x = a[0] + dx * STEP * (q - i), y = a[1] + dy * STEP * (q - i);
      ctx.moveTo(x - dx * 3.4 - dy * 3.4, y - dy * 3.4 + dx * 3.4);
      ctx.lineTo(x + dx * 1.6, y + dy * 1.6);
      ctx.lineTo(x - dx * 3.4 + dy * 3.4, y - dy * 3.4 - dx * 3.4);
    }
    ctx.stroke();
    for (const [x, y] of p.walls) {
      const r = 15 + Math.sin(t * 13) * 2;
      ctx.fillStyle = '#8ee8ff'; ctx.strokeStyle = '#123a66'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + t * 2; ctx.lineTo(x + Math.cos(a) * r * (i % 2 ? 0.55 : 1), y + Math.sin(a) * r * (i % 2 ? 0.55 : 1)); }
      ctx.closePath(); ctx.stroke(); ctx.fill();
    }
    const [ex, ey] = p.end;
    if (p.stopped) {
      ctx.strokeStyle = '#3d0f2c'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(ex - 11, ey - 11); ctx.lineTo(ex + 11, ey + 11); ctx.moveTo(ex + 11, ey - 11); ctx.lineTo(ex - 11, ey + 11); ctx.stroke();
      ctx.strokeStyle = '#ff6a7a'; ctx.lineWidth = 7; ctx.stroke();
    } else {
      const r = 19 + Math.sin(t * 9) * 1.6;
      for (const [k, c] of [[1.16, '#2a0a3c'], [1, '#fff'], [0.72, CAST[p.c]!.b], [0.38, '#fff']] as [number, string][]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(ex, ey, r * k, 0, TAU); ctx.fill(); }
    }
  }
}

/** Rings on everybody the shot will meet; hearts on those that will join. Drawn over the herd. */
export function drawMarks(ctx: Ctx, a: Art, fc: Forecast, t: number): void {
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath();
  for (const m of fc.marks) if (m.what === 'pop') { ctx.moveTo(m.x + 17, m.y); ctx.arc(m.x, m.y, 17, 0, TAU); }
  ctx.stroke();
  for (const m of fc.marks) {
    const beat = Math.sin(t * 12) * 1.6;
    switch (m.what) {
      case 'pop': case 'thorn': case 'wall-giant': continue;
      case 'no':
        // one of two shots may do it right: then the ✕ of the other says nothing
        if (!fc.marks.some((q) => (q.what === 'boss' || q.what === 'gate' || q.what === 'light') && Math.hypot(q.x - m.x, q.y - m.y) < 12)) sign(ctx, 'no', m.x, m.y, 21);
        continue;
      case 'gate': a.text.draw(ctx, '×2', m.x, m.y, 26 + beat, { style: 'gold', fix: 26 }); continue;
      case 'boss':
        if (m !== fc.marks.find((q) => q.what === 'boss')) continue; // it jumps away after the first blow
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r + 11 + beat, 0, TAU);
        ctx.strokeStyle = '#3a1238'; ctx.lineWidth = 11; ctx.stroke(); ctx.strokeStyle = '#ffe23f'; ctx.lineWidth = 6; ctx.stroke();
        continue;
      case 'balloon':
        // everybody inside this ring goes with it
        ctx.setLineDash([9, 8]); ctx.lineDashOffset = -t * 30; ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(58,18,56,.8)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(m.x, m.y, PIECE.balloon.blast! + beat, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ffe23f'; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
        continue;
      case 'light': ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(m.x, m.y, 27 + beat, 0, TAU); ctx.stroke(); continue;
      case 'stir': ctx.strokeStyle = '#ffe23f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(m.x, m.y, 29 + beat, -1.2, 1.9); ctx.stroke(); continue; // half a ring: half the work
    }
    const r = (m.what === 'pal' ? 20 : m.r + 8) + Math.sin(t * 12) * 1.6;
    ctx.strokeStyle = '#4a0f3c'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = m.what === 'pal' ? '#ff8ac4' : '#ffe23f'; ctx.lineWidth = 4; ctx.stroke();
    const y = m.y - r - 5 - Math.abs(Math.sin(t * 7 + m.x)) * 4, s = m.what === 'pal' ? 8 : 12;
    ctx.beginPath(); heartPath(ctx, m.x, y, s); ctx.strokeStyle = '#5a0f2c'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#ff5c9c'; ctx.fill();
  }
}

type Tone = 'go' | 'no' | 'wait';
export interface Badge { tone: Tone; w: number; draw: (ctx: Ctx) => void }

/** What the loop would do if it closed now, as a small picture. */
export function badgeFor(a: Art, s: State, pv: Preview, fc: Forecast | null, t: number, roped: boolean): Badge | null {
  const face = (ctx: Ctx, c: number, mood: 'idle' | 'fly' | 'dizzy' | 'squish', x: number, r = 13): void => a.cast.draw(ctx, c, mood, x, 0, r, t, { phase: x });
  if (!roped && pv.kind !== 'none') return { tone: 'no', w: 122, draw: (ctx) => { a.guests.draw(ctx, 'coil-off', -40, 0, 0.8); a.text.draw(ctx, 'まってね', 18, 1, 18, { style: 'white' }); } };
  const ins = s.walkers.filter((w) => pv.ids.includes(w.id));
  if (pv.kind === 'shot' && fc) {
    const c = pv.odds![0]!.c;
    const size = 22 + Math.min(11, Math.log2(Math.max(1, fc.mult)) * 1.3);
    const label = fc.mult > 1 ? '×' + fc.mult : 'ぽーん';
    const w = a.text.width(label, size) + 62;
    return { tone: 'go', w, draw: (ctx) => { face(ctx, c, 'fly', -w / 2 + 23, 12.5); a.text.draw(ctx, label, 16, 1, size, { style: fc.mult >= 32 ? 'pink' : 'gold' }); } };
  }
  if (pv.kind === 'finale') return { tone: 'go', w: 150, draw: (ctx) => a.text.draw(ctx, `${pv.total}ひき！`, 0, 1, 28, { style: 'gold' }) };
  if (pv.kind === 'small') return { tone: 'wait', w: 124, draw: (ctx) => a.text.draw(ctx, `${pv.total} / ${T.finaleMin}`, 0, 1, 25, { style: 'white' }) };
  if (pv.kind === 'bunch') return { tone: 'go', w: 128, draw: (ctx) => { for (let i = 0; i < 3; i++) face(ctx, ins[0]!.c, 'idle', -46 + i * 14, 11); a.text.draw(ctx, 'ぎゅっ', 26, 1, 20, { style: 'white' }); } };
  if (pv.kind === 'crowd') return { tone: 'no', w: 134, draw: (ctx) => a.text.draw(ctx, `${pv.total}  おおい`, 0, 1, 23, { style: 'red' }) };
  if (pv.kind === 'tie') {
    const kinds = [...new Set(ins.map((w) => w.c))];
    const n = ins.length / kinds.length;
    const w = kinds.length * 54 + 14;
    return { tone: 'no', w, draw: (ctx) => kinds.forEach((c, i) => {
      const x = (i - (kinds.length - 1) / 2) * 54;
      face(ctx, c, 'dizzy', x - 9, 12);
      a.text.draw(ctx, String(n), x + 11, 2, 20, { style: 'white' });
      if (i) a.text.draw(ctx, '=', x - 27, 1, 20, { style: 'red' });
    }) };
  }
  if (pv.kind === 'tickle') return { tone: 'wait', w: 100, draw: (ctx) => { for (let i = 0; i < 3; i++) { ctx.fillStyle = i < Math.min(2, pv.total) ? '#ffe23f' : 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc((i - 1) * 25, 0, 9, 0, TAU); ctx.fill(); } } };
  return null;
}

/** Best place near the loop that neither the thumb nor the path covers. */
export function placeBadge(path: readonly Point[], finger: Point, fc: Forecast | null, w: number, top: number, bottom: number): Point {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of path) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = w / 2 + 6;
  const fit = (x: number, y: number): Point => [Math.max(half, Math.min(375 - half, x)), Math.max(top, Math.min(bottom, y))];
  const spots = [fit(cx, y0 - 38), fit(cx, y0 - 74), fit(x0 - half - 14, cy - 20), fit(x1 + half + 14, cy - 20), fit(cx - half - 20, y0 - 40), fit(cx + half + 20, y0 - 40), fit(cx, y1 + 40)];
  let best = spots[0]!, low = Infinity;
  spots.forEach((p, i) => {
    let cost = i * 10;
    const dx = Math.abs(p[0] - finger[0]) - w / 2, dy = finger[1] - p[1];
    if (dx < 34 && dy < 48 && dy > -110) cost += 200; // under the thumb or the hand below it
    if (p[0] + half > x0 && p[0] - half < x1 && p[1] + 22 > y0 && p[1] - 22 < y1) cost += 70;
    if (fc) for (const f of fc.paths) for (let k = 0; k < Math.min(f.pts.length, 40); k += 4) { const q = f.pts[k]!; if (Math.abs(q[0] - p[0]) < half && Math.abs(q[1] - p[1]) < 26) cost += 9; }
    if (fc) for (const m of fc.marks) if (m.what !== 'pop' && Math.abs(m.x - p[0]) < half + m.r && Math.abs(m.y - p[1]) < 24 + m.r) cost += 30;
    if (cost < low) { low = cost; best = p; }
  });
  return best;
}

export function drawBadge(ctx: Ctx, b: Badge, x: number, y: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  if (b.tone === 'go') { const k = 1 + Math.sin(t * 11) * 0.03; ctx.scale(k, k); } else if (b.tone === 'no') ctx.translate(Math.sin(t * 40) * 1.2, 0);
  ctx.fillStyle = b.tone === 'no' ? 'rgba(92,24,52,.95)' : 'rgba(38,16,78,.95)';
  ctx.strokeStyle = b.tone === 'go' ? '#ffe23f' : b.tone === 'no' ? '#ff8a8a' : '#b9a9dd';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.roundRect(-b.w / 2, -21, b.w, 42, 21); ctx.fill(); ctx.stroke();
  b.draw(ctx);
  ctx.restore();
}

// ------------------------------------------------------------ pictures for the cards
type Pic = (ctx: Ctx, age: number) => void;
const row = (n: number, gap: number, i: number): number => (i - (n - 1) / 2) * gap;

export const pics = {
  /** ●● = ●● : the same number of each kind. */
  tie: (a: Art, kinds: number[], each: number): Pic => (ctx, t) => {
    const n = Math.min(3, each), gw = n * 24 + 34, total = kinds.length * gw - 34;
    kinds.forEach((c, k) => {
      const x0 = -total / 2 + k * gw + 12;
      for (let i = 0; i < n; i++) a.cast.draw(ctx, c, 'dizzy', x0 + i * 24, 0, 14, t, { phase: i });
      if (k) a.text.draw(ctx, '=', x0 - 29, 0, 28, { style: 'red' });
    });
  },
  /** Too many in one loop. */
  crowd: (a: Art, kinds: number[], most: number): Pic => (ctx, t) => {
    const n = Math.min(most + 3, kinds.length), gap = Math.min(28, 252 / n);
    for (let i = 0; i < n; i++) a.cast.draw(ctx, kinds[i]!, i < most ? 'squish' : 'dizzy', row(n, gap, i), i < most ? 0 : -4 + Math.sin(t * 9 + i) * 3, 14, t, { phase: i });
    const x = row(n, gap, most) - gap / 2;
    ctx.strokeStyle = '#ff6a7a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, -22); ctx.lineTo(x, 20); ctx.stroke();
  },
  /** Seats left empty: at least three. */
  few: (a: Art, kinds: number[]): Pic => (ctx, t) => {
    const n = Math.max(3, kinds.length);
    for (let i = 0; i < n; i++) {
      const x = row(n, 42, i), c = kinds[i];
      if (c !== undefined) a.cast.draw(ctx, c, 'idle', x, 0, 15, t, { phase: i });
      else { ctx.strokeStyle = '#ffe23f'; ctx.lineWidth = 3; ctx.setLineDash([5, 6]); ctx.lineDashOffset = -t * 20; ctx.beginPath(); ctx.arc(x, 0, 15, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    }
  },
  /** A loop drawn round a mixed little group. */
  loop: (a: Art): Pic => (ctx, t) => {
    const k = Math.min(1, (t % 1.6) / 0.9), P: Point[] = [];
    for (let i = 0; i <= 22 * k; i++) { const q = 0.7 + (i / 22) * TAU; P.push([Math.cos(q) * 60, Math.sin(q) * 24]); }
    for (let i = 0; i < 3; i++) a.cast.draw(ctx, i === 1 ? 0 : 1, k >= 1 ? 'squish' : 'idle', row(3, 32, i), i === 1 ? -3 : 3, 13, t, { phase: i });
    if (P.length > 2) { drawRope(ctx, P, t, { width: 4.5, mood: 'go' }); const e = P[P.length - 1]!; a.guests.draw(ctx, 'hand', e[0], e[1], 0.6, -0.4); }
  },
  /** The rope comes back. */
  rope: (a: Art): Pic => (ctx, t) => {
    a.guests.draw(ctx, 'coil-off', -54, 0, 1.1);
    a.text.draw(ctx, '→', 0, 0, 26, { style: 'white' });
    a.guests.draw(ctx, 'coil', 54, 0, 1.1 + Math.sin(t * 8) * 0.07);
  },
  /** `c` hits friends of its own kind. */
  friends: (a: Art, c: number): Pic => (ctx, t) => {
    const u = Math.min(1, (t % 1.5) / 0.6);
    for (let i = 0; i < 3; i++) { const x = -4 + i * 46; const hit = u * 150 - 100 > x - 20; a.cast.draw(ctx, c, hit ? 'fly' : 'idle', x, hit ? -4 : 0, 15, t, { phase: i }); if (hit) { ctx.beginPath(); heartPath(ctx, x + 14, -19, 6); ctx.fillStyle = '#ff5c9c'; ctx.fill(); } }
    a.cast.draw(ctx, c, 'fly', Math.min(-50, -112 + u * 62), 0, 16, t, { rot: 0.12, sx: 1.15, sy: 0.9 });
  },
  /** Only its own kind moves the giant. */
  giant: (a: Art, c: number): Pic => (ctx, t) => {
    const u = (t % 1.2) / 1.2;
    a.cast.draw(ctx, c, 'fly', -92 + Math.min(1, u * 1.8) * 62, 2, 14, t, { rot: 0.1 });
    a.text.draw(ctx, '→', -8, 1, 22, { style: 'white' });
    a.cast.draw(ctx, c, u > 0.55 ? 'wow' : 'idle', 52, 0, 21, t, { sx: 1 + Math.max(0, 0.7 - u) * 0.04 });
  },
  /** Five pushers break a chestnut. */
  chestnut: (a: Art): Pic => (ctx, t) => {
    for (let i = 0; i < 5; i++) a.cast.draw(ctx, i % 2 ? 1 : 2, 'squish', -118 + i * 24, 0, 12, t, { phase: i });
    a.text.draw(ctx, '→', 14, 0, 24, { style: 'white' });
    a.guests.draw(ctx, 'chestnut', 66, 0, 0.8 + Math.sin(t * 20) * 0.03);
  },
  bell: (a: Art, c: number | null): Pic => (ctx, t) => {
    a.cast.draw(ctx, c ?? 0, 'fly', -62, 2, 15, t);
    a.text.draw(ctx, '→', -14, 0, 24, { style: 'white' });
    a.guests.draw(ctx, 'bell', 46, 0, 0.85, Math.sin(t * 9) * 0.25);
  },
  parade: (a: Art, c: number): Pic => (ctx, t) => {
    for (let i = 0; i < 7; i++) a.cast.draw(ctx, c, 'fly', row(7, 36, i), -Math.abs(Math.sin(t * 8 + i)) * 6, 15, t, { phase: i });
  },
} satisfies Record<string, (a: Art, ...x: never[]) => Pic>;

// ------------------------------------------------------------ the ghost finger
type Cand = { hull: Point[]; per: number; n: number; odds: unknown[] };

/** Limits of a loop that a beginner can copy. */
export const EASY = { inMin: 3, inMax: 5, perimeter: 320 };
/**
 * A search for a loop worth showing, in small bites: trying one shot in the real physics takes a
 * tenth of a millisecond, a whole search ten. `next()` is one bite; the result is null when the
 * field has nothing to show.
 */
export type Search = Generator<void, Point[] | null>;
const BITE = 10;
export function search(s: State, easy: boolean): Search {
  const frozen = cloneState(s); // the herd walks on meanwhile
  return s.cfg.goal ? stageSearch(frozen) : easy ? easySearch(frozen) : findSearch(frozen);
}
/** All at once, for scripts and tests. */
export function run(g: Search): Point[] | null {
  for (;;) { const r = g.next(); if (r.done) return r.value; }
}
export const easyHint = (s: State): Point[] | null => run(easySearch(s));
export const findHint = (s: State): Point[] | null => run(s.cfg.goal ? stageSearch(s) : findSearch(s));

/** The easiest loop on the field to copy: small, short, one flyer, and it meets a friend. */
function* easySearch(s: State): Search {
  let best: Point[] | null = null, top = -Infinity, n = 0;
  const cs = candidates(s, 5, 1) as unknown as Cand[];
  yield;
  for (const c of cs) {
    if (c.per > EASY.perimeter || c.odds.length !== 1) continue;
    const pv = preview(s, c.hull), inside = pv.ids.length;
    if (pv.kind !== 'shot' || inside < EASY.inMin || inside > EASY.inMax) continue;
    if (++n % BITE === 0) yield;
    const f = forecast(s, pv);
    if (!f || !f.pals || f.paths.some((p) => p.stopped)) continue;
    const v = f.pals * 2 - (f.paths.some((p) => p.walls.length) ? 3 : 0) - inside - c.per / 200;
    if (v > top) { top = v; best = c.hull; }
  }
  return best && fromThumb(best);
}

/** A loop worth showing: short, and its path meets friends. */
function* findSearch(s: State): Search {
  const cs = candidates(s, 4, 2) as unknown as Cand[];
  yield;
  const good: { c: Cand; v: number }[] = [];
  for (const c of cs) {
    if (c.per > 430 || s.thorns.some((t) => Math.hypot(t.x - c.hull[0]![0], t.y - c.hull[0]![1]) < 24)) continue;
    const v = Math.log2(estimate(s, c) + 1) * 3 + c.n - c.per / 110 - (c.odds.length > 1 ? 4 : 0); // one flyer is easier to read than two
    good.push({ c, v });
  }
  good.sort((a, b) => b.v - a.v);
  // of the best guesses, the first whose real path meets two friends and does not end at a chestnut
  let one: Cand | undefined;
  for (const { c } of good.slice(0, 14)) {
    const f = forecast(s, preview(s, c.hull));
    if (!f || !f.pals) continue;
    if (f.pals >= 2 && !f.paths[0]!.stopped) return fromThumb(c.hull);
    one ??= c;
  }
  const best = one ?? good[0]?.c;
  return best ? fromThumb(best.hull) : null;
}

/**
 * On a stage the loop that brings the goal nearest is shown, friends or not: it hits the piece, the
 * giant or the bell. Where a tied bunch is needed first, that is what is shown.
 */
function* stageSearch(s: State): Search {
  if (s.cfg.goal!.type === 'gang' && !s.walkers.some((w) => w.bunch)) {
    const b = (bunchCandidates(s) as unknown as Cand[]).sort((p, q) => q.n * 40 - q.per - (p.n * 40 - p.per))[0];
    if (b) return fromThumb(b.hull);
  }
  let best: Point[] | null = null, top = 0, n = 0;
  const now = progress(s) as number, cs = candidates(s, 5, 2) as unknown as Cand[];
  yield;
  for (const c of cs) {
    if (c.per > 430) continue;
    if (++n % BITE === 0) yield;
    const f = forecast(s, preview(s, c.hull));
    if (!f) continue;
    const gain = (progress(f.after) as number) - now, v = (gain * 12 + f.pals) / (1 + c.per / 300) - (c.odds.length > 1 ? 0.5 : 0);
    if (v > top) { top = v; best = c.hull; }
  }
  return best && fromThumb(best);
}
/** Did this shot do any good: a friend, or a step towards the goal? */
export const helps = (s: State, f: Forecast): boolean => f.pals > 0 || (!!s.cfg.goal && (progress(f.after) as number) > (progress(s) as number) + 0.05);
export const progressOf = (s: State): number => (s.cfg.goal ? (progress(s) as number) : 0);
/** Start a shown loop at its lower right, where a thumb would. */
export function fromThumb(hull: Point[]): Point[] {
  let at = 0;
  hull.forEach((p, i) => { if (p[0] + p[1] > hull[at]![0] + hull[at]![1]) at = i; });
  const p = [...hull.slice(at), ...hull.slice(0, at)];
  return [...p, p[0]!];
}
export const lessonHint = (s: State, who: number[]): Point[] => fromThumb(hullAround(s, who.map((i) => s.walkers[i]!).filter(Boolean), 25));

/** The part of a loop drawn after share `u` of its length. */
export function partOf(P: readonly Point[], u: number): Point[] {
  let go = perimeter(P as Point[]) * Math.min(1, u);
  const out: Point[] = [P[0]!];
  for (let i = 1; i < P.length && go > 0; i++) {
    const a = P[i - 1]!, b = P[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, k = Math.min(1, go / d);
    out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    go -= d;
  }
  return out;
}

