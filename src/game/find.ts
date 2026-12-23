/** find: loops with a wanted result, for `__dbg` (pictures of rare moments, scripted players). */
import { candidates } from '../sim/players';
import { forecast } from '../sim/forecast';
import { circle, preview, type Point, type State } from '../sim/rules';
import { findHint, fromThumb, progressOf } from './guide';

export function findLoop(s: State, what: string): Point[] | null {
  if (what === 'shot') return findHint(s);
  if (what === 'giant' || what === 'bank' || what === 'best' || what === 'goal') {
    let best: Point[] | null = null, top = 0;
    for (const c of candidates(s) as unknown as { hull: Point[] }[]) {
      const f = forecast(s, preview(s, c.hull));
      if (!f) continue;
      const v = what === 'goal' ? (progressOf(f.after) - progressOf(s)) * 1000 + f.pals * 5 + (f.paths[0]!.walls.length ? 2 : 0) : what === 'giant' ? (f.giant ? f.mult * (f.bankedGiant ? 20 : 1) : 0) : what === 'bank' ? (f.paths[0]!.walls.length ? f.mult : 0) : f.mult;
      if (v > top) { top = v; best = c.hull; }
    }
    return best && fromThumb(best);
  }
  for (let r = 34; r < 175; r += 12)
    for (let y = s.A.y0 + r * 0.7; y < s.A.y1 - r * 0.5; y += 22)
      for (let x = s.A.x0 + r * 0.7; x < s.A.x1 - r * 0.5; x += 22) {
        const c = circle(s, x, y, r, 30, 0.8);
        const p = preview(s, c);
        if (p.kind === what && (what !== 'crowd' || (p.total > 9 && p.total < 12)) && (what !== 'finale' || p.total >= 24)) return c;
      }
  return null;
}
