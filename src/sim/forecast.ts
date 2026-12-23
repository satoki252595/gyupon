/**
 * forecast: where the shot of a loop would go if the herd stood still. The physics are those of the
 * rules (`flight`); this only sorts what happened into things to draw. The page shows it while the
 * finger draws; the helper uses it to choose loops worth showing.
 */
import { flight, inPoly, PIECE, R, T, type Ev, type Flight, type Point, type Preview, type State } from './rules.ts';

export interface Mark {
  /** `no`: it is hit, but not the right way (✕). `turn`: the flight bounces off here. */
  what: 'pop' | 'pal' | 'giant' | 'bell' | 'wall-giant' | 'thorn' | 'balloon' | 'gate' | 'light' | 'wake' | 'stir' | 'boss' | 'no';
  /** Creature id for 'pop' and 'pal', else -1. */
  id: number;
  x: number;
  y: number;
  r: number;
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
  /** Where the shot leaves the おみこし. */
  carried: Point | null;
  /** The state afterwards. */
  after: State;
}

export const STEP = 6;

/** The same line with a point every STEP px. */
function even(P: Point[]): Point[] {
  const out: Point[] = [P[0]!];
  let rest = STEP;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1]!, b = P[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let at = rest;
    for (; at <= d; at += STEP) out.push([a[0] + ((b[0] - a[0]) * at) / d, a[1] + ((b[1] - a[1]) * at) / d]);
    rest = at - d;
  }
  return out;
}

const PIECES: Record<string, Mark['what']> = { balloon: 'balloon', gate: 'gate', lantern: 'light', wake: 'wake', stir: 'stir', bossHit: 'boss', gateNo: 'no', lanternNo: 'no', bossNo: 'no', bell: 'bell', giantGo: 'giant', giantHit: 'wall-giant', stuck: 'thorn' };

export function forecast(s: State, pv: Preview): Forecast | null {
  if (pv.kind !== 'shot' || !pv.odds) return null;
  const f: Flight = flight(s, pv, true);
  const out: Forecast = { paths: [], marks: [], mult: f.mult, pals: 0, pops: f.pops, giant: false, bankedGiant: false, carried: null, after: f.state };
  const lands = f.events.filter((e) => e.t === 'land'), stuck = f.events.filter((e) => e.t === 'stuck');
  for (const p of f.paths) {
    const l = p.pts.at(-1)!;
    // the last step of a flight is only in the events
    const i = lands.findIndex((e) => e.c === p.c && Math.hypot(e.x - l[0], e.y - l[1]) < 14);
    const end: Point = i < 0 ? l : [lands[i]!.x, lands[i]!.y];
    if (i >= 0) lands.splice(i, 1);
    const on = (x: number, y: number): boolean => p.pts.some((q) => q[0] === x && q[1] === y);
    const walls = f.events.filter((e) => e.t === 'bounce' && on(e.x, e.y)).map((e): Point => [e.x, e.y]);
    for (const e of f.events) {
      if (e.t !== 'drum') continue;
      // the star stands where the path leaves the drum
      const q = p.pts.find(([x, y]) => Math.hypot(x - e.x, y - e.y) < PIECE.drum.r + T.radius + 3);
      if (q) { const d = Math.hypot(q[0] - e.x, q[1] - e.y) || 1; walls.push([e.x + ((q[0] - e.x) / d) * PIECE.drum.r, e.y + ((q[1] - e.y) / d) * PIECE.drum.r]); }
    }
    out.paths.push({ c: p.c, pts: even([...p.pts, end]), walls, stopped: stuck.some((e) => Math.hypot(e.x - end[0], e.y - end[1]) < 40), end });
  }
  const who = new Map(s.walkers.map((w) => [`${w.x},${w.y}`, w.id]));
  const meet = (what: 'pop' | 'pal', e: Ev): void => {
    const id = who.get(`${e.x},${e.y}`);
    out.marks.push({ what, id: id ?? -1, x: e.x, y: e.y, r: R });
  };
  const said = new Set<string>();
  let turned = false;
  for (const e of f.events) {
    if (e.t === 'pop') meet('pop', e);
    else if (e.t === 'join') { out.pals++; meet('pal', e); } else if (e.t === 'bounce' || e.t === 'drum') turned = true;
    else if (e.t === 'push') out.carried = [e.x, e.y];
    else if (PIECES[e.t]) {
      const what = PIECES[e.t]!, key = `${what}${Math.round(e.x)},${Math.round(e.y)}`;
      if (e.t === 'giantGo') { out.giant = true; out.bankedGiant = turned; }
      if (said.has(key)) continue;
      said.add(key);
      const r = e.t.startsWith('giant') ? 38 : e.t.startsWith('boss') ? PIECE.boss.r : e.t.startsWith('gate') ? 20 : e.t === 'bell' ? 26 : e.t === 'stuck' ? 14 : 20;
      out.marks.push({ what, id: -1, x: e.x, y: e.y, r });
    }
  }
  return out;
}

export { inPoly };
