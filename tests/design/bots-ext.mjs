// Players for the night stages. Stroke / candidates / bunchCandidates are the design's (bots-base.mjs = bots.mjs on core-ext).
import * as G from './core.mjs';
import { Stroke, mkRng, candidates, bunchCandidates, makeBot as festivalBot } from './bots.mjs';
const { DT, T } = G;
const hyp = Math.hypot;
const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());

// how close to the goal a state is, with part-credit a person can see (damaged sleeper, mikoshi nearer the shrine)
export function progress(s) {
  const g = s.cfg.goal.type;
  let v = G.goalValue(s);
  if (g === 'pop') return v / 15;
  if (g === 'wake') for (const p of s.props) if (p.t === 'sleeper' && !(p.off > 0)) v += (2 - p.hp) * 0.5;
  if (g === 'carry') {
    const m = s.props.find(p => p.t === 'mikoshi'), h = s.props.find(p => p.t === 'shrine');
    if (m && h) v = v * 10 - hyp(m.x - h.x, m.y - h.y) / 60;
  }
  return v;
}
const W = 150;
function look(s, cd) {
  const f = G.flight(s, cd);
  const d = progress(f.state) - progress(s);
  return f.paid / s.level + f.pops + d * W;
}
const anyBunch = s => s.walkers.some(w => w.bunch);
function options(s, kmax, stride) {
  const cs = candidates(s, kmax, stride);
  if (s.cfg.goal.type === 'gang' && !anyBunch(s)) for (const b of bunchCandidates(s)) cs.push({ ...b, bunch: true });
  return cs;
}
function rollout(s, hull, speed) {
  const c = G.cloneState(s);
  const st = new Stroke(hull, speed);
  let steps = 0;
  while (!st.done && c.phase === s.phase) { for (const m of st.next()) G.act(c, m); G.step(c); steps++; }
  while (c.flyers.length && steps < 420 && c.phase === s.phase) { G.step(c); steps++; }
  return (c.stored - s.stored) / s.level * 0.3 + (c.pops - s.pops) + (progress(c) - progress(s)) * 1000;
}
function ring(s, x, y, r) { return G.circle(s, x, y, r, 28); }
const near = (s, x, y) => s.walkers.filter(w => !(w.dizzy > 0)).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y));
function target(s) {
  return s.props.find(p => !(p.off > 0) && p.t !== 'shrine') || s.giant || s.bell || s.walkers.find(w => w.par) || s.thorns[0];
}
const LAZY = {
  sweep(s, R, k, r) { const A = s.A, spots = [[.27, .2], [.73, .2], [.73, .5], [.27, .5], [.27, .8], [.73, .8]]; const [a, b] = spots[k % 6]; return ring(s, A.x0 + (A.x1 - A.x0) * a, A.y0 + (A.y1 - A.y0) * b, r); },
  oddpoke(s, R, k, pad) {
    const ws = s.walkers.filter(w => !(w.dizzy > 0)); const st = (R() * ws.length) | 0;
    for (let i = 0; i < ws.length; i++) { const o = ws[(st + i) % ws.length]; const [, a, b] = near(s, o.x, o.y); if (b && a.c !== o.c && b.c !== o.c && a.c === b.c) { const x = (o.x + a.x + b.x) / 3, y = (o.y + a.y + b.y) / 3; return ring(s, x, y, Math.max(hyp(o.x - x, o.y - y), hyp(a.x - x, a.y - y), hyp(b.x - x, b.y - y)) + pad); } }
    return null;
  },
  anyn(s, R, k, n) {
    const ws = s.walkers.filter(w => !(w.dizzy > 0)); const o = ws[(R() * ws.length) | 0]; if (!o) return null;
    const g = near(s, o.x, o.y).slice(0, n), x = g.reduce((a, w) => a + w.x, 0) / g.length, y = g.reduce((a, w) => a + w.y, 0) / g.length;
    return ring(s, x, y, Math.max(...g.map(w => hyp(w.x - x, w.y - y))) + 12);
  },
  shiny(s, R, k, r) { const t = target(s), A = s.A; return t ? ring(s, t.x + (R() - .5) * 30, t.y + (R() - .5) * 30, r) : ring(s, A.x0 + (A.x1 - A.x0) * (.25 + R() * .5), A.y0 + (A.y1 - A.y0) * (.2 + R() * .6), r); },
  random(s, R) { const A = s.A; return ring(s, A.x0 + 15 + R() * (A.x1 - A.x0 - 30), A.y0 + 15 + R() * (A.y1 - A.y0 - 30), 30 + R() * 55); },
  densest(s) { let best = null, bn = -1; for (const w of s.walkers) { const n = s.walkers.filter(o => hyp(o.x - w.x, o.y - w.y) < 60).length; if (n > bn) { bn = n; best = w; } } return best && ring(s, best.x, best.y, 62); },
};
// name -> [kind, parameter, finger speed]
export const LAZY_SET = { anyn4: ['anyn', 4, 600], anyn6: ['anyn', 6, 900], sweep70: ['sweep', 70, 900], oddpoke: ['oddpoke', 20, 900], shiny85: ['shiny', 85, 900], shiny60: ['shiny', 60, 600], densest: ['densest', 0, 300], random: ['random', 0, 500] };

export function makeBot(name, seed) {
  const R = mkRng(seed ^ 0x5bd1e995);
  let stroke = null, wait = 0.3, pending = null, k = 0;
  function choose(s) {
    if (s.phase !== 'play' || s.flyers.length) return null;
    const lazy = LAZY_SET[name];
    if (lazy) { const [kind, p, v] = lazy; const pts = LAZY[kind](s, R, k++, p); wait = 0.2; if (!pts) { wait = 0.3; return null; } return new Stroke(pts, v, false); }
    if (name === 'planner') {
      const cs = options(s, 8, 2);
      const b = cs.filter(c => c.bunch).sort((a, b) => b.n - a.n)[0];
      if (b) { wait = 0.1; return new Stroke(b.hull, 600); }
      if (!cs.length) { wait = 0.4; return null; }
      for (const c of cs) c.rank = c.bunch ? 60 : look(s, c) / (c.per / 600 + 0.5);
      cs.sort((a, b) => b.rank - a.rank);
      let best = null, bv = -1e9;
      for (const c of cs.slice(0, 10)) { const v = (c.bunch ? 80 : rollout(s, c.hull, 600)) / (c.per / 600 + 1); if (v > bv) { bv = v; best = c; } }
      wait = 0.1;
      return new Stroke(best.hull, 600);
    }
    // human | beginner | maxn
    if (!pending) {
      const cs = name === 'human' ? options(s, 6, 2) : candidates(s, 6, 2);
      if (!cs.length) { wait = 0.5; return null; }
      for (const c of cs) c.v = c.bunch ? 1e4 + c.n : name === 'maxn' ? c.n * 1000 - c.per : name === 'beginner' ? R() / (c.per + 100) : (c.bunch ? 60 : look(s, c)) * (0.75 + R() * 0.5) / (c.per / 300 + 1.2);
      cs.sort((a, b) => b.v - a.v);
      pending = cs[0]; wait = name === 'maxn' ? 0.3 : 0.7;
      return null;
    }
    const p = pending; pending = null; wait = 0.1;
    const ids = new Set(p.bunch ? [] : [...p.odds, ...p.pushers].map(w => w.id));
    let hull = p.hull;
    if (ids.size) { const now = s.walkers.filter(w => ids.has(w.id)); if (now.length < 3) return null; hull = G.hullAround(s, now); }
    const ox = gauss(R) * 6, oy = gauss(R) * 6;
    hull = hull.filter((_, i) => i % 2 === 0 || hull.length < 12).map(q => [q[0] + ox + gauss(R) * 5, q[1] + oy + gauss(R) * 5]);
    return new Stroke(hull, 300);
  }
  return {
    tick(s) {
      if (s.phase !== 'play') return [];
      if (!stroke) {
        if (wait > 0) { wait -= DT; return []; }
        stroke = choose(s);
        if (!stroke) return [];
      }
      const cmds = stroke.next();
      if (stroke.done) stroke = null;
      return cmds;
    },
  };
}

// one game up to the goal or the end; reach[k] = [loops used, seconds] when the goal count first reached k
export function play(stage, H, bot, seed) {
  const s = G.createGame(seed, stage, { W: 375, H });
  const b = makeBot(bot, seed * 7 + 3);
  const L0 = s.loopsLeft, reach = [];
  let first = null;
  while (s.phase === 'play' && s.step < 60 * 200) {
    for (const c of b.tick(s)) G.act(s, c);
    G.step(s);
    const v = Math.floor(G.goalValue(s) + 1e-9);
    while (reach.length < v) reach.push([L0 - s.loopsLeft, +s.t.toFixed(1)]);
  }
  const out = { reach, win: s.win ? 1 : 0, t: +s.t.toFixed(1), used: L0 - s.loopsLeft, pops: s.pops, left: G.goalLeft(s), share: null };
  if (!s.win) return out;
  const before = s.score, last = festivalBot('human', seed);      // the finale of a cleared stage: its share of the points
  while (s.phase !== 'over') { for (const c of last.tick(s)) G.act(s, c); G.step(s); }
  return { ...out, share: (s.score - before) / s.score };
}
