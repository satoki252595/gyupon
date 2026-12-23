// new lazy / degenerate habits against the copied core. usage: node attack.mjs <cells> [seeds] [from] [H] [W]
import * as G from './core.mjs';
import { Stroke, mkRng, makeBot, med } from './bots.mjs';
const { DT } = G;
const hyp = Math.hypot;
const near = (s, x, y) => s.walkers.filter(w => !(w.dizzy > 0)).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y));
const ring = (s, x, y, r) => G.circle(s, x, y, r, 28);

// habit(s, R, k, p) -> [points] ; p = tuned params [radius, speed, pause]
const H = {
  // fixed grid of fast circles, never looks
  sweep(s, R, k, [r]) { const A = s.A, spots = [[.27, .2], [.73, .2], [.73, .5], [.27, .5], [.27, .8], [.73, .8]]; const [a, b] = spots[k % 6]; return ring(s, A.x0 + (A.x1 - A.x0) * a, A.y0 + (A.y1 - A.y0) * b, r); },
  // "find one that looks different from its two neighbours": ring those three
  oddpoke(s, R, k, [pad]) {
    const ws = s.walkers.filter(w => !(w.dizzy > 0)); const st = (R() * ws.length) | 0;
    for (let i = 0; i < ws.length; i++) { const o = ws[(st + i) % ws.length]; const [, a, b] = near(s, o.x, o.y); if (b && a.c !== o.c && b.c !== o.c && a.c === b.c) { const x = (o.x + a.x + b.x) / 3, y = (o.y + a.y + b.y) / 3; return ring(s, x, y, Math.max(hyp(o.x - x, o.y - y), hyp(a.x - x, a.y - y), hyp(b.x - x, b.y - y)) + pad); } }
    return null;
  },
  // ring any friend and its n-1 nearest, colours ignored
  anyn(s, R, k, [n]) {
    const ws = s.walkers.filter(w => !(w.dizzy > 0)); const o = ws[(R() * ws.length) | 0]; if (!o) return null;
    const g = near(s, o.x, o.y).slice(0, n), x = g.reduce((a, w) => a + w.x, 0) / g.length, y = g.reduce((a, w) => a + w.y, 0) / g.length;
    return ring(s, x, y, Math.max(...g.map(w => hyp(w.x - x, w.y - y))) + 12);
  },
  // "go for the shiny thing": big ring around whatever is special on screen, else around the middle
  shiny(s, R, k, [r]) { const t = s.giant || s.bell; const A = s.A; return t ? ring(s, t.x, t.y, r) : ring(s, A.x0 + (A.x1 - A.x0) * (.25 + R() * .5), A.y0 + (A.y1 - A.y0) * (.2 + R() * .6), r); },
  // one long oval that sweeps a whole band of the screen, alternating
  band(s, R, k, [ry]) { const A = s.A, cx = (A.x0 + A.x1) / 2, cy = A.y0 + (A.y1 - A.y0) * [.2, .5, .8][k % 3]; return Array.from({ length: 29 }, (_, i) => [cx + Math.cos(i / 28 * 6.283) * 120, cy + Math.sin(i / 28 * 6.283) * ry]); },
  // does nothing all run, only the last loop
  wait() { return null; },
};
const GRID = {
  sweep: [[55], [70], [90]], oddpoke: [[8], [20], [34]], anyn: [[3], [4], [6]], shiny: [[60], [85], [110]], band: [[35], [55], [80]], wait: [[0]],
};
const SPEEDS = [300, 600, 900, 1200];

export function run(name, params, speed, seed, mode, W = 375, Hh = 549, bigFinale = true, cfg = undefined) {
  const s = G.createGame(seed, mode, { rule: 'few', W, H: Hh, cfg }), R = mkRng(seed * 31 + 9);
  const vols = []; let stroke = null, wait = 0.3, k = 0, last = 0, lastAt = 0, dead = 0, finalePts = 0, preFinale = null;
  const other = H[name] ? null : makeBot(name, seed * 7 + 3);
  while (s.phase !== 'over' && s.step < 60 * 130) {
    if (other) { for (const c of other.tick(s)) G.act(s, c); }
    else {
      if (stroke && s.phase === 'finale' && s.finaleT < DT * 1.5) stroke = null;
      if (!stroke) {
        if (wait > 0) wait -= DT;
        else if (!G.hasRope(s) || (process.env.CALM && s.flyers.length)) {}
        else {
          let pts = null;
          if (s.phase === 'finale') { if (!s.finaleShot && bigFinale) pts = G.circle(s, s.W / 2, (s.A.y0 + s.A.y1) / 2, Math.min(165, (s.A.y1 - s.A.y0) / 2), 44); }
          else pts = H[name](s, R, k++, params);
          if (pts) stroke = new Stroke(pts, speed, false); else wait = 0.3;
        }
      }
      if (stroke) { for (const c of stroke.next()) G.act(s, c); if (stroke.done) { stroke = null; wait = +process.env.PAUSE || 0.2; } }
    }
    for (const e of G.step(s)) { if (e.t === 'finaleStart') preFinale = s.score; if (e.t === 'volley' && !e.finale) vols.push(e); }
    if (s.score !== last) { if (s.phase === 'play') dead = Math.max(dead, s.t - lastAt); last = s.score; lastAt = s.t; }
  }
  if (preFinale !== null) finalePts = s.score - preFinale;
  return { score: s.score, win: s.win ? 1 : 0, dead, finaleShare: s.score ? finalePts / s.score : 0, pops: s.pops, fm: s.finaleMult, best: s.bestMult, vols, fevers: s.fevers };
}

export function cell(name, params, speed, mode, seeds, from, W, Hh, bigFinale) {
  const rows = [];
  for (let i = from; i < from + seeds; i++) rows.push(run(name, params, speed, i, mode, W, Hh, bigFinale));
  const m = k => med(rows.map(r => r[k]));
  return { score: m('score'), mean: Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length), win: +(rows.reduce((a, r) => a + r.win, 0) / rows.length).toFixed(2), dead: +m('dead').toFixed(1), finShare: +m('finaleShare').toFixed(2), pops: m('pops'), fm: m('fm'), best: m('best') };
}

if (process.argv[1].endsWith('lazy.mjs')) {
  const names = process.argv[2].split(','), seeds = +(process.argv[3] || 30), from = +(process.argv[4] || 5001), Hh = +(process.argv[5] || 549), W = +(process.argv[6] || 375);
  for (const n of names) {
    let best = null;
    for (const p of GRID[n]) for (const v of n === 'wait' ? [600] : SPEEDS) {
      const r = cell(n, p, v, 'run', Math.min(seeds, 14), 101, W, Hh);
      if (!best || r.score > best.r.score) best = { p, v, r };
    }
    const out = { habit: n, p: best.p, v: best.v, run: cell(n, best.p, best.v, 'run', seeds, from, W, Hh) };
    if (n !== 'wait') for (const m of ['s1', 's2', 's3']) out[m] = cell(n, best.p, best.v, m, seeds, from, W, Hh).win;
    console.log(JSON.stringify(out));
  }
}
