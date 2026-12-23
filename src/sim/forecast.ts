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

export function forecast(s: State, pv: Preview): Forecast | null {
  if (pv.kind !== 'shot' || !pv.odds || !pv.dirs) return null;
  const A = s.A;
  const n = pv.n ?? 0;
  const out: Forecast = { paths: [], marks: [], mult: 1, pals: 0, pops: n, giant: false, bankedGiant: false };
  const seen = new Set(pv.ids);
  let giantUp = !!s.giant;
  let bellUp = !!s.bell && s.bell.cool <= 0;
  const up = (k: number): void => void (out.mult = Math.min(T.multCap, out.mult * k));
  const r = n >= T.bigN ? T.radiusBig : T.radius;
  pv.odds.forEach((o, i) => {
    const d = pv.dirs![i]!;
    let { x, y } = o;
    let { dx, dy } = d;
    let left = rangeFor(n) * s.reach;
    let banks = 0;
    let banked = false;
    let bounced = false;
    const p: FlightPath = { c: o.c, pts: [[x, y]], walls: [], stopped: false, end: [x, y] };
    while (left > 0 && !p.stopped) {
      x += dx * STEP;
      y += dy * STEP;
      left -= STEP;
      let hit = false;
      if (x < A.x0 + r) { x = A.x0 + r; dx = Math.abs(dx); hit = true; }
      if (x > A.x1 - r) { x = A.x1 - r; dx = -Math.abs(dx); hit = true; }
      if (y < A.y0 + r) { y = A.y0 + r; dy = Math.abs(dy); hit = true; }
      if (y > A.y1 - r) { y = A.y1 - r; dy = -Math.abs(dy); hit = true; }
      if (hit) {
        bounced = true;
        p.walls.push([x, y]);
        if (banks < T.bankMax) { banks++; banked = true; }
      }
      p.pts.push([x, y]);
      for (const w of s.walkers) {
        if (seen.has(w.id) || (w.x - x) ** 2 + (w.y - y) ** 2 >= (r + R) ** 2) continue;
        seen.add(w.id);
        if (w.c !== o.c) {
          out.pops++;
          out.marks.push({ what: 'pop', id: w.id, x: w.x, y: w.y, r: R, mult: out.mult });
          continue;
        }
        const gang = w.bunch ? s.walkers.filter((q) => q.bunch === w.bunch) : [w];
        for (const q of gang) {
          seen.add(q.id);
          out.pops++;
          if (out.pals >= T.maxRecruits) {
            out.marks.push({ what: 'pop', id: q.id, x: q.x, y: q.y, r: R, mult: out.mult });
            continue;
          }
          if (banked) { banked = false; up(T.bankMul); }
          out.pals++;
          up(T.joinMul);
          out.marks.push({ what: 'pal', id: q.id, x: q.x, y: q.y, r: R, mult: out.mult });
        }
      }
      const g = s.giant;
      if (g && giantUp && Math.hypot(g.x - x, g.y - y) < r + g.r) {
        giantUp = false;
        if (g.c === o.c || (g.hits >= 2 && !s.cfg.strictGiant)) {
          up(4);
          out.giant = true;
          out.bankedGiant = bounced;
          out.marks.push({ what: 'giant', id: -1, x: g.x, y: g.y, r: g.r, mult: out.mult });
        } else {
          // the wrong giant: the flyer bounces off
          const nx = x - g.x;
          const ny = y - g.y;
          const m = Math.hypot(nx, ny) || 1;
          const dot = (dx * nx + dy * ny) / m;
          if (dot < 0) { dx -= (2 * dot * nx) / m; dy -= (2 * dot * ny) / m; }
          out.marks.push({ what: 'wall-giant', id: -1, x: g.x, y: g.y, r: g.r, mult: out.mult });
        }
      }
      const b = s.bell;
      if (b && bellUp && (!s.cfg.strictBell || o.c === b.c) && Math.hypot(b.x - x, b.y - y) < r + b.r) {
        bellUp = false;
        up(2);
        out.marks.push({ what: 'bell', id: -1, x: b.x, y: b.y, r: b.r, mult: out.mult });
      }
      if (n < T.bigN) {
        for (const t of s.thorns) {
          if (Math.hypot(t.x - x, t.y - y) >= r + 9) continue;
          p.stopped = true;
          out.marks.push({ what: 'thorn', id: t.id, x: t.x, y: t.y, r: 14, mult: out.mult });
        }
      }
    }
    p.end = [x, y];
    out.paths.push(p);
  });
  return out;
}

/** Seconds a flight of this preview lasts, about. */
export const flightSeconds = (s: State, n: number): number => (rangeFor(n) * s.reach) / (T.flySpeed ?? 520) + 8 * DT;

export { inPoly };
