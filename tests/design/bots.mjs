// Bots for ぎゅーぽん! (round 2). Browser-safe policies + a node measuring runner:
//   node bots.mjs --cells planner:run,maxn:run --seeds 40 --from 1 --rule few --W 375 --H 549 --out x.json
import * as G from './core.mjs';
const { T, DT } = G;
const hyp = Math.hypot;

export function mkRng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// one finger stroke along a polyline at a given finger speed
export class Stroke {
  constructor(pts, speed, closed = true) {
    this.p = closed ? pts.concat([pts[0]]) : pts;
    this.speed = speed; this.seg = 0; this.off = 0; this.started = false; this.done = false;
  }
  next() {
    const p = this.p;
    if (!this.started) { this.started = true; return [{ type: 'down', x: p[0][0], y: p[0][1] }]; }
    let go = this.speed * DT;
    while (this.seg < p.length - 1) {
      const a = p[this.seg], b = p[this.seg + 1];
      const L = hyp(b[0] - a[0], b[1] - a[1]) || 1e-6;
      if (this.off + go < L) {
        this.off += go;
        const k = this.off / L;
        return [{ type: 'move', x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k }];
      }
      go -= L - this.off; this.off = 0; this.seg++;
    }
    this.done = true;
    const l = p[p.length - 1];
    return [{ type: 'move', x: l[0], y: l[1] }, { type: 'up' }];
  }
}

// every "odd one + its nearest pushers" loop that really fires
export function candidates(s, kmax = 8, stride = 1) {
  const ws = s.walkers.filter(w => !(w.dizzy > 0));
  const seen = new Set(), out = [];
  for (let oi = 0; oi < ws.length; oi += stride) {
    const o = ws[oi];
    const others = ws.filter(w => w.c !== o.c && hyp(w.x - o.x, w.y - o.y) < 130)
      .sort((a, b) => hyp(a.x - o.x, a.y - o.y) - hyp(b.x - o.x, b.y - o.y));
    if (others.length < 2) continue;
    const sides = [others, others.filter(w => w.x < o.x + 6), others.filter(w => w.x > o.x - 6), others.filter(w => w.y < o.y + 6), others.filter(w => w.y > o.y - 6)];
    for (const fr of sides) {
      for (const k of [2, 3, 4, 5, 8]) {
        if (k > kmax || k > fr.length) break;
        const members = [o, ...fr.slice(0, k)];
        const key = members.map(m => m.id).sort((a, b) => a - b).join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        const hull = G.hullAround(s, members);
        const per = G.perimeter(hull);
        if (per > G.ropeOf(s) - 8) break;
        const inside = ws.filter(w => G.inPoly(w.x, w.y, hull));
        const c = G.preview(s, hull);
        if (c.kind !== 'shot') continue;
        const k2 = inside.map(w => w.id).sort((a, b) => a - b).join(',');
        if (k2 !== key && seen.has(k2)) continue;
        seen.add(k2);
        out.push({ hull, per, odds: c.odds, pushers: c.pushers, dirs: c.dirs, n: c.n, ids: c.ids });
      }
    }
  }
  return out;
}

// loops that only set up: three or more of one colour
export function bunchCandidates(s) {
  const ws = s.walkers.filter(w => !(w.dizzy > 0) && !w.bunch && !w.par), out = [], seen = new Set();
  for (const o of ws) {
    const same = ws.filter(w => w.c === o.c && hyp(w.x - o.x, w.y - o.y) < 110).sort((a, b) => hyp(a.x - o.x, a.y - o.y) - hyp(b.x - o.x, b.y - o.y)).slice(0, 5);
    if (same.length < 3) continue;
    const hull = G.hullAround(s, same);
    const c = G.preview(s, hull);
    if (c.kind !== 'bunch') continue;
    const key = c.ids.slice().sort((a, b) => a - b).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ hull, per: G.perimeter(hull), n: c.total });
  }
  return out;
}

// the straight-line reading a person makes from the preview arrow: who of my colour, how many others, walls
export function estimate(s, cd) {
  const A = s.A;
  let mult = 1, val = cd.n;
  const skip = new Set(cd.ids), bunches = new Set();
  for (let i = 0; i < cd.odds.length; i++) {
    const o = cd.odds[i], d = cd.dirs[i];
    let x = o.x, y = o.y, dx = d.dx, dy = d.dy, left = G.rangeFor(cd.n) * s.reach, banks = 0;
    const r = cd.n >= T.bigN ? T.radiusBig : T.radius, rr = (r + G.R) ** 2;
    let gDone = false, bDone = false, stuck = false, banked = false;
    while (left > 0 && !stuck) {
      x += dx * 12; y += dy * 12; left -= 12;
      let b = false;
      if (x < A.x0 + r) { x = A.x0 + r; dx = Math.abs(dx); b = true; }
      if (x > A.x1 - r) { x = A.x1 - r; dx = -Math.abs(dx); b = true; }
      if (y < A.y0 + r) { y = A.y0 + r; dy = Math.abs(dy); b = true; }
      if (y > A.y1 - r) { y = A.y1 - r; dy = -Math.abs(dy); b = true; }
      if (b && banks < T.bankMax) { banks++; banked = true; }
      for (const t of s.thorns) if (hyp(t.x - x, t.y - y) < r + 9 && cd.n < T.bigN) stuck = true;
      for (const w of s.walkers) {
        if (skip.has(w.id)) continue;
        if ((w.x - x) ** 2 + (w.y - y) ** 2 < rr) {
          skip.add(w.id);
          if (w.c === o.c) {
            if (banked) { banked = false; mult = Math.min(T.multCap, mult * T.bankMul); }
            const gang = w.bunch ? s.walkers.filter(q => q.bunch === w.bunch) : [w];
            if (!bunches.has(w.bunch || -w.id)) {
              bunches.add(w.bunch || -w.id);
              for (const q of gang) { skip.add(q.id); mult = Math.min(T.multCap, mult * T.joinMul); val += mult * 2.2; }
            }
          } else if (s.rule !== 'onlyOwn') val += mult;
        }
      }
      const g = s.giant;
      if (g && !gDone && hyp(g.x - x, g.y - y) < r + g.r) { gDone = true; if (o.c === g.c || (g.hits >= 2 && !s.cfg.strictGiant)) { mult = Math.min(T.multCap, mult * 4); val += mult * 8 + (s.cfg.goal?.type === 'giant' ? 3000 : 0); } else val += 6; }
      const be = s.bell;
      if (be && be.cool <= 0 && !bDone && (!s.cfg.strictBell || o.c === be.c) && hyp(be.x - x, be.y - y) < r + be.r) { bDone = true; mult *= 2; val += mult * 3 + (s.cfg.goal?.type === 'bell' ? 3000 : 0); }
    }
  }
  return val;
}

export function rollout(s, hull, speed) {
  const c = G.cloneState(s);
  c.ropes = T.charges;
  const st = new Stroke(hull, speed);
  let steps = 0;
  while (!st.done && c.phase === s.phase) { for (const m of st.next()) G.act(c, m); G.step(c); steps++; }
  while (c.flyers.length && steps < 420 && c.phase === s.phase) { G.step(c); steps++; }
  let v = (c.stored - s.stored) / s.level;
  // a person also values what the shot leaves behind: the stored finale multiplier, and the stage goal
  if (s.mode === 'run') v += (c.finaleMult - s.finaleMult) * 250 + (c.giants - s.giants) * 600 + (c.streak - s.streak) * 200;
  const g = s.cfg.goal;
  if (g?.type === 'pop') v += (c.pops - s.pops) * 30;
  if (g?.type === 'combo') v += (c.combos - s.combos) * 2000;
  if (g?.type === 'bell') v += (c.bells - s.bells) * 4000;
  if (g?.type === 'giant') v += (c.giants - s.giants) * 4000;
  return { value: v, time: steps * DT, rate: v / (steps * DT * 0.5 + 0.8) };
}

export function bestPlan(s, { topK = 8, speed = 600, stride = 1 } = {}) {
  const cs = candidates(s, 8, stride);
  if (!cs.length) return null;
  for (const c of cs) { c.est = estimate(s, c); c.rank = c.est / (c.per / speed + 0.5); }
  cs.sort((a, b) => b.rank - a.rank);
  let best = null;
  const pool = new Set([...cs.slice(0, topK), ...cs.slice().sort((a, b) => b.est - a.est).slice(0, 4)]);
  for (const c of pool) {
    c.r = rollout(s, c.hull, speed);
    if (!best || c.r.rate > best.r.rate) best = c;
  }
  return best;
}

function finaleCircle(s) {
  let best = null, bn = -1;
  for (const w of s.walkers) {
    const n = s.walkers.filter(o => hyp(o.x - w.x, o.y - w.y) < 120).length;
    if (n > bn) { bn = n; best = w; }
  }
  return G.circle(s, best.x, best.y, 130, 44);
}

function densest(s, r = 60) {
  let best = null, bn = -1;
  for (const w of s.walkers) {
    const n = s.walkers.filter(o => hyp(o.x - w.x, o.y - w.y) < r).length;
    if (n > bn) { bn = n; best = w; }
  }
  return best;
}

const BLIND = 0.3;      // fitted to the measured first-timers: first まつり 12 to 24 s, about 23,000 points under the old rules, 60 % of them from the finale
const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R());

export function makeBot(name, seed = 1, hooks = {}) {
  const Rn = mkRng(seed ^ 0x5bd1e995);
  let stroke = null, wait = 0.3, pending = null, turn = 0, last = null;

  function choose(s) {
    const A = s.A;
    const rx = () => A.x0 + 15 + Rn() * (A.x1 - A.x0 - 30), ry = () => A.y0 + 15 + Rn() * (A.y1 - A.y0 - 30);
    const fx = f => A.x0 + (A.x1 - A.x0) * f, fy = f => A.y0 + (A.y1 - A.y0) * f;
    const fin = s.phase === 'finale';
    if (fin && s.finaleShot) return null;
    switch (name) {
      case 'idle': return null;
      case 'random': wait = 0.2 + Rn() * 0.7; return new Stroke(G.circle(s, rx(), ry(), 30 + Rn() * 55, 24, Rn() * 7), 500, false);
      case 'mash': {
        wait = 0;
        const x = rx(), y = ry(), pts = [[x, y]];
        for (let i = 0; i < 6; i++) pts.push([x + (Rn() - 0.5) * 160, y + (Rn() - 0.5) * 160]);
        return new Stroke(pts, 1400, false);
      }
      case 'gesture': wait = 0.3; return new Stroke(G.circle(s, fx(0.5), fy(0.55), 62), 600, false);      // always the same circle, same place
      case 'rhythm': {                                                                                    // tuned fixed rhythm over four places
        const spots = [[0.27, 0.25], [0.73, 0.25], [0.73, 0.73], [0.27, 0.73]];
        const [a, b] = spots[turn++ % 4];
        wait = 0.55; return new Stroke(G.circle(s, fx(a), fy(b), 64), 700, false);
      }
      case 'giantloop': case 'giantfast': { wait = 0.2; return new Stroke(G.circle(s, fx(0.3 + Rn() * 0.4), fy(0.3 + Rn() * 0.4), 92, 36), name === 'giantfast' ? 600 : 300, false); }
      case 'densest': {                                                                                   // "always the biggest crowd"
        if (s.flyers.length) return null;
        const w = densest(s); wait = 0.3; if (!w) return null;
        return new Stroke(G.circle(s, w.x, w.y, 62), 300, false);
      }
      case 'maxn': case 'nearest': case 'greedy': {
        if (s.flyers.length) return null;
        if (fin) return new Stroke(finaleCircle(s), 600, false);
        const cs = candidates(s);
        if (!cs.length) { wait = 0.4; return null; }
        let c;
        if (name === 'maxn') c = cs.sort((a, b) => b.n - a.n || a.per - b.per)[0];
        else if (name === 'nearest') c = cs.sort((a, b) => a.per - b.per)[0];
        else c = cs.map(c => (c.e = estimate(s, c), c)).sort((a, b) => b.e - a.e)[0];
        wait = 0.2;
        return new Stroke(c.hull, 500);
      }
      case 'planner': {
        if (s.flyers.length) return null;
        if (fin) return new Stroke(finaleCircle(s), 600, false);
        hooks.decision?.(s);
        const c = bestPlan(s, { topK: hooks.topK ?? 8, speed: 600, stride: 2 });
        wait = 0.1;
        if (!c) { wait = 0.4; return null; }
        return new Stroke(c.hull, 600);
      }
      case 'bank': case 'nobank': case 'setup': {       // technique probes: greedy reading with one habit added or removed
        if (s.flyers.length) return null;
        if (fin) return new Stroke(finaleCircle(s), 600, false);
        const cs = candidates(s);
        if (name === 'setup' && turn++ % 4 === 0) {
          const b = bunchCandidates(s).sort((a, b) => b.n - a.n)[0];
          if (b) { wait = 0.2; return new Stroke(b.hull, 500); }
        }
        if (!cs.length) { wait = 0.4; return null; }
        const saved = T.bankMul; if (name === 'nobank') T.bankMul = 1;
        for (const c of cs) c.e = estimate(s, c) / (c.per / 500 + 0.6);
        T.bankMul = saved;
        cs.sort((a, b) => b.e - a.e);
        wait = 0.2;
        return new Stroke(cs[0].hull, 500);
      }
      case 'slow': {
        // the slow beginner: a loop every 3.3 to 4.5 s round one odd friend and 2 to 4 of one colour beside it; no thought to the flight
        if (!pending) { pending = { at: s.t }; wait = last === null ? 1.5 : Math.max(0, 3.3 + Rn() * 1.2 - (s.t - last)); return null; }
        pending = null;
        if (fin) return new Stroke(finaleCircle(s), 300, false);
        last = s.t;
        const ws = s.walkers.filter(w => !(w.dizzy > 0));
        let members = null;
        const blind = Rn() < BLIND;      // sees friends of one colour and forgets the odd one
        for (let k = 0; k < 12 && !members; k++) {
          const o = ws[(Rn() * ws.length) | 0], c = (o.c + 1 + ((Rn() * (s.nc - 1)) | 0)) % s.nc;
          const g = ws.filter(w => w.c === c && hyp(w.x - o.x, w.y - o.y) < 105).sort((a, b) => hyp(a.x - o.x, a.y - o.y) - hyp(b.x - o.x, b.y - o.y)).slice(0, 2 + ((Rn() * 3) | 0));
          if (g.length >= 2) members = blind ? g : [o, ...g];
        }
        if (!members) return null;
        const ox = gauss(Rn) * 6, oy = gauss(Rn) * 6;
        return new Stroke(G.hullAround(s, members).filter((_, i, h) => i % 2 === 0 || h.length < 12).map(q => [q[0] + ox + gauss(Rn) * 5, q[1] + oy + gauss(Rn) * 5]), 300);
      }
      case 'human': case 'h_maxn': case 'h_near': case 'h_mindless': {
        // 0.7 s to decide, 300 px/s finger, thumb error; reads the arrow (with 25% misjudgement), never looks ahead
        if (s.flyers.length) return null;
        if (!pending) {
          if (fin) { pending = { finale: true }; wait = 0.7; return null; }
          const cs = candidates(s, 6, 2);
          if (!cs.length) { wait = 0.5; return null; }
          for (const c of cs) c.v = name === 'h_maxn' ? c.n * 1000 - c.per : name === 'h_near' ? -c.per : name === 'h_mindless' ? Rn() / (c.per + 100) : estimate(s, c) * (0.75 + Rn() * 0.5) / (c.per / 300 + 1.2);
          cs.sort((a, b) => b.v - a.v);
          pending = cs[0]; wait = name === 'human' ? 0.7 : 0.3;
          return null;
        }
        const p = pending; pending = null; wait = 0.1;
        let hull;
        if (p.finale) hull = finaleCircle(s);
        else {
          const ids = new Set([...p.odds, ...p.pushers].map(w => w.id));
          const now = s.walkers.filter(w => ids.has(w.id));
          if (now.length < 3) return null;
          hull = G.hullAround(s, now);
        }
        const ox = gauss(Rn) * 6, oy = gauss(Rn) * 6;
        hull = hull.filter((_, i) => i % 2 === 0 || hull.length < 12).map(q => [q[0] + ox + gauss(Rn) * 5, q[1] + oy + gauss(Rn) * 5]);
        return new Stroke(hull, 300);
      }
    }
    return null;
  }

  return {
    name,
    tick(s) {
      if (s.phase === 'over') return [];
      if (stroke && s.phase === 'finale' && s.finaleT < DT * 1.5) { stroke = null; pending = null; }
      if (!stroke) {
        if (wait > 0) { wait -= DT; return []; }
        if (!G.hasRope(s)) return [];
        stroke = choose(s);
        if (!stroke) return [];
      }
      const cmds = stroke.next();
      if (stroke.done) stroke = null;
      return cmds;
    },
  };
}

// ---------------- measuring runner (node only) ----------------
export function play(botName, seed, mode, opts = {}, hooks = {}) {
  const s = G.createGame(seed, mode, opts);
  const bot = makeBot(botName, seed * 7 + 3, hooks);
  let first5 = null, lastScore = 0, lastAt = 0, dead = 0, finaleAt = null, lastEv = 0, gap = 0;
  const vols = [], tiers = [0, 0, 0, 0], evs = [];
  const kinds = { shot: 0, tie: 0, crowd: 0, bunch: 0, tickle: 0, none: 0, finale: 0, norope: 0, small: 0 };
  let fevers = 0;
  while (s.phase !== 'over' && s.step < 60 * 130) {
    for (const c of bot.tick(s)) G.act(s, c);
    const ev = G.step(s);
    let pops = 0;
    for (const k in s.vols) pops = Math.max(pops, s.vols[k].count);
    if (first5 === null && pops >= 5) first5 = s.t;
    if (s.score !== lastScore) { if (s.phase === 'play') dead = Math.max(dead, s.t - lastAt); lastScore = s.score; lastAt = s.t; }
    for (const e of ev) {
      if (e.t !== 'cancel' && e.t !== 'spawn') { gap = Math.max(gap, s.t - lastEv); lastEv = s.t; }
      if (e.t === 'volley') { vols.push({ t: s.t, count: e.count, mult: e.mult, finale: e.finale, joins: e.joins }); tiers[e.tier]++; }
      if (e.t === 'loop') kinds[e.kind]++;
      if (e.t === 'finaleStart') finaleAt = s.t;
      if (e.t === 'event') evs.push([e.kind, +s.t.toFixed(1)]);
      if (e.t === 'fever') fevers++;
    }
  }
  if (s.phase === 'over' && !s.win) dead = Math.max(dead, s.t - lastAt);
  let big = null;
  for (const v of vols) if (!big || v.count >= big.count) big = v;
  const loops = Object.values(kinds).reduce((a, b) => a + b, 0);
  return {
    spare: s.loopsLeft, vols, score: s.score, win: s.win, dur: s.t, pops: s.pops, first5, dead, gap, finaleAt, fevers, evs,
    bigIsFinale: !!big?.finale, finaleMult: s.finaleMult, peak: s.peak, bestMult: s.bestMult, giants: s.giants, bells: s.bells,
    preBig: Math.max(0, ...vols.filter(v => !v.finale).map(v => v.count)), finale: vols.find(v => v.finale)?.count ?? 0,
    tiers, loops, kinds, banks: s.banks, joins: s.joins, left: G.goalLeft(s),
  };
}

export const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[(b.length - 1) >> 1] : 0; };

export function summarise(rows) {
  const n = rows.length;
  const share = f => +(rows.filter(f).length / n).toFixed(3);
  const tiers = rows.reduce((a, r) => a.map((v, i) => v + r.tiers[i]), [0, 0, 0, 0]);
  const tt = tiers[1] + tiers[2] + tiers[3] || 1;
  const kinds = rows.reduce((a, r) => { for (const k in r.kinds) a[k] = (a[k] || 0) + r.kinds[k]; return a; }, {});
  const lp = Object.values(kinds).reduce((a, b) => a + b, 0) || 1;
  return {
    n, score: med(rows.map(r => r.score)), win: share(r => r.win), pops: med(rows.map(r => r.pops)),
    dur: +med(rows.map(r => r.dur)).toFixed(1),
    first5in8: share(r => r.first5 !== null && r.first5 <= 8), first5med: +med(rows.map(r => r.first5 ?? 999)).toFixed(1),
    deadMed: +med(rows.map(r => r.dead)).toFixed(1), deadMax: +Math.max(...rows.map(r => r.dead)).toFixed(1),
    gapMed: +med(rows.map(r => r.gap)).toFixed(2),
    bigIsFinale: share(r => r.bigIsFinale), preBig: med(rows.map(r => r.preBig)), finale: med(rows.map(r => r.finale)),
    finaleMult: med(rows.map(r => r.finaleMult)), bestMult: med(rows.map(r => r.bestMult)),
    fevers: med(rows.map(r => r.fevers)), feverAny: share(r => r.fevers > 0),
    giants: med(rows.map(r => r.giants)), bells: med(rows.map(r => r.bells)), events: med(rows.map(r => r.evs.length)),
    banks: med(rows.map(r => r.banks)), joins: med(rows.map(r => r.joins)), loops: med(rows.map(r => r.loops)),
    pct: { shot: +((kinds.shot || 0) / lp).toFixed(2), tie: +((kinds.tie || 0) / lp).toFixed(2), bunch: +((kinds.bunch || 0) / lp).toFixed(2), none: +(((kinds.none || 0) + (kinds.tickle || 0)) / lp).toFixed(2) },
    tierShare: [1, 2, 3].map(i => +(tiers[i] / tt).toFixed(3)),
    leftMed: med(rows.map(r => r.left)),
  };
}

const isMain = typeof process !== 'undefined' && process.argv?.[1]?.endsWith('bots.mjs');
if (isMain) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const seeds = +arg('seeds', 40), from = +arg('from', 1);
  const cells = arg('cells', 'random:run,human:run').split(',');
  const out = arg('out', null), tune = arg('tune', null);
  const opts = { rule: arg('rule', 'few'), W: +arg('W', 375), H: +arg('H', 549) };
  if (tune) Object.assign(T, JSON.parse(tune));
  const stageTune = arg('stage', null);
  if (stageTune) { const o = JSON.parse(stageTune); for (const k in o) Object.assign(G.STAGES[k], o[k]); }
  const fs = await import('node:fs');
  const res = {};
  for (const cell of cells) {
    const t0 = Date.now();
    const [bot, mode] = cell.split(':');
    const rows = [];
    for (let seed = from; seed < from + seeds; seed++) {
      rows.push(play(bot, seed, mode, opts));
      if (Date.now() - t0 > +arg('cap', 55) * 1000) break;
    }
    res[cell] = summarise(rows);
    const r = res[cell];
    console.log(cell, arg('brief', 0) ? JSON.stringify({ n: r.n, score: r.score, win: r.win, f5: r.first5in8, dead: r.deadMed, deadMax: r.deadMax, pct: r.pct, big: r.bigIsFinale, left: r.leftMed }) : JSON.stringify(r), ((Date.now() - t0) / 1000).toFixed(1) + 's');
    if (out) fs.writeFileSync(new URL(out, import.meta.url), JSON.stringify(res, null, 1));
  }
}
