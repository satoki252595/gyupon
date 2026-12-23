/**
 * forecast: where the shot of a loop would go if everybody stood still. The page draws it while
 * the finger draws; the helper uses it to choose loops worth showing.
 */
import { DT, inPoly, R, rangeFor, T, type Point, type Preview, type State } from './rules.ts';

export interface Mark {
  what: 'pop' | 'pal' | 'giant' | 'bell' | 'wall-giant' | 'thorn';
  /** Creature id for 'pop' and 'pal'. */
  id: number;
  x: number;
  y: number;
  r: number;
  /** Multiplier after it. */
  mult: number;
}
export interface FlightPath {
  c: number;
  /** One point every `STEP` px. */
  pts: Point[];
  walls: Point[];
  /** A chestnut stops it here. */
  stopped: boolean;
  end: Point;
}
export interface Forecast {
  paths: FlightPath[];
  marks: Mark[];
  mult: number;
  pals: number;
  pops: number;
  /** It reaches the giant of its own kind; `banked` = after a wall. */
  giant: boolean;
  bankedGiant: boolean;
}

export const STEP = 6;

interface Ball { c: number; x: number; y: number; dx: number; dy: number; left: number; r: number; gen: number; banks: number; banked: boolean; bounced: boolean; big: boolean; path: FlightPath | null }

export function forecast(s: State, pv: Preview): Forecast | null {
  if (pv.kind !== 'shot' || !pv.odds || !pv.dirs) return null;
  const A = s.A;
  const n = pv.n ?? 0;
  const out: Forecast = { paths: [], marks: [], mult: 1, pals: 0, pops: n, giant: false, bankedGiant: false };
  const seen = new Set(pv.ids);
  let giantUp = !!s.giant;
  let bellUp = !!s.bell && s.bell.cool <= 0;
  const up = (k: number): void => void (out.mult = Math.min(T.multCap, out.mult * k));
  const balls: Ball[] = pv.odds.map((o, i) => {
    const d = pv.dirs![i]!;
    const path: FlightPath = { c: o.c, pts: [[o.x, o.y]], walls: [], stopped: false, end: [o.x, o.y] };
    out.paths.push(path);
    return { c: o.c, x: o.x, y: o.y, dx: d.dx, dy: d.dy, left: rangeFor(n) * s.reach, r: n >= T.bigN ? T.radiusBig : T.radius, gen: 0, banks: 0, banked: false, bounced: false, big: n >= T.bigN, path };
  });
  // friends that were caught fly too: they take others out of the way, but catch nobody
  const join = (q: { id: number; x: number; y: number; c: number }, b: Ball, dx: number, dy: number): void => {
    seen.add(q.id);
    out.pops++;
    out.pals++;
    up(T.joinMul);
    out.marks.push({ what: 'pal', id: q.id, x: q.x, y: q.y, r: R, mult: out.mult });
    const m = Math.hypot(dx, dy) || 1;
    balls.push({ c: q.c, x: q.x, y: q.y, dx: dx / m, dy: dy / m, left: Math.max(T.recruitMin!, b.left * T.recruitKeep!), r: 15, gen: b.gen + 1, banks: 9, banked: false, bounced: false, big: false, path: null });
  };
  for (let live = true; live; ) {
    live = false;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]!;
      if (b.left <= 0) continue;
      live = true;
      b.x += b.dx * STEP;
      b.y += b.dy * STEP;
      b.left -= STEP;
      let hit = false;
      if (b.x < A.x0 + b.r) { b.x = A.x0 + b.r; b.dx = Math.abs(b.dx); hit = true; }
      if (b.x > A.x1 - b.r) { b.x = A.x1 - b.r; b.dx = -Math.abs(b.dx); hit = true; }
      if (b.y < A.y0 + b.r) { b.y = A.y0 + b.r; b.dy = Math.abs(b.dy); hit = true; }
      if (b.y > A.y1 - b.r) { b.y = A.y1 - b.r; b.dy = -Math.abs(b.dy); hit = true; }
      if (hit) {
        b.bounced = true;
        b.path?.walls.push([b.x, b.y]);
        if (b.gen === 0 && b.banks < T.bankMax) { b.banks++; b.banked = true; }
      }
      b.path?.pts.push([b.x, b.y]);
      for (let k = s.walkers.length - 1; k >= 0; k--) {
        const w = s.walkers[k]!;
        const dx = w.x - b.x, dy = w.y - b.y;
        if (seen.has(w.id) || dx * dx + dy * dy > (b.r + R) ** 2) continue;
        const same = w.c === b.c, room = out.pals < T.maxRecruits;
        if (same && b.banked && room) { b.banked = false; up(T.bankMul); }
        if (same && w.bunch) {
          const gang = s.walkers.filter((q) => q.bunch === w.bunch && !seen.has(q.id));
          gang.forEach((q, g) => {
            const q0 = Math.atan2(b.dy, b.dx) + (g - (gang.length - 1) / 2) * 0.55;
            if (out.pals < T.maxRecruits) join(q, b, Math.cos(q0), Math.sin(q0));
            else { seen.add(q.id); out.pops++; }
          });
        } else if (same && b.gen < T.genMax! && room) {
          const m = Math.hypot(dx, dy) || 1;
          join(w, b, dx / m + b.dx * 0.9, dy / m + b.dy * 0.9);
        } else {
          seen.add(w.id);
          out.pops++;
          if (b.path) out.marks.push({ what: 'pop', id: w.id, x: w.x, y: w.y, r: R, mult: out.mult });
        }
      }
      if (!b.big)
        for (const t of s.thorns) {
          if (Math.hypot(t.x - b.x, t.y - b.y) >= b.r + 9) continue;
          b.left = 0;
          if (b.path) { b.path.stopped = true; out.marks.push({ what: 'thorn', id: t.id, x: t.x, y: t.y, r: 14, mult: out.mult }); }
        }
      const g = s.giant;
      if (g && giantUp && b.left > 0 && Math.hypot(g.x - b.x, g.y - b.y) < b.r + g.r) {
        if (g.c === b.c || (g.hits >= 2 && !s.cfg.strictGiant)) {
          giantUp = false;
          up(4);
          out.giant = true;
          out.bankedGiant = b.bounced;
          out.marks.push({ what: 'giant', id: -1, x: g.x, y: g.y, r: g.r, mult: out.mult });
        } else {
          // the wrong giant: the flyer bounces off
          const nx = b.x - g.x, ny = b.y - g.y, m = Math.hypot(nx, ny) || 1, dot = (b.dx * nx + b.dy * ny) / m;
          if (dot < 0) { b.dx -= (2 * dot * nx) / m; b.dy -= (2 * dot * ny) / m; }
          if (b.path) out.marks.push({ what: 'wall-giant', id: -1, x: g.x, y: g.y, r: g.r, mult: out.mult });
        }
      }
      const bell = s.bell;
      if (bell && bellUp && b.left > 0 && (!s.cfg.strictBell || b.c === bell.c) && Math.hypot(bell.x - b.x, bell.y - b.y) < b.r + bell.r) {
        bellUp = false;
        up(2);
        out.marks.push({ what: 'bell', id: -1, x: bell.x, y: bell.y, r: bell.r, mult: out.mult });
      }
      if (b.path) b.path.end = [b.x, b.y];
    }
  }
  return out;
}

/** Seconds a flight of this preview lasts, about. */
export const flightSeconds = (s: State, n: number): number => (rangeFor(n) * s.reach) / (T.flySpeed ?? 520) + 8 * DT;

export { inPoly };
