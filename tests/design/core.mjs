// ぎゅーぽん! (round 2) complete rules as a pure, seeded, fixed-step simulation.
// No DOM, no Date, no Math.random. 60 steps per second. World size is a parameter: it is the phone's size.
export const DT = 1 / 60;
export const R = 15;

export function arenaFor(W, H) { return { x0: 16, y0: 100, x1: W - 16, y1: H - 12 }; }

// every tunable number lives here
export const T = {
  rope: 600, ropeFever: 900, ropeFinal: 1200,
  slow: 0.22,                 // world speed while the finger draws
  walk: 20,
  flySpeed: 520,
  range0: 250, rangeStep: 18, rangeMax: 6,   // flight length = range0 + rangeStep * min(pushers, rangeMax)
  radius: 17, radiusBig: 17, bigN: 5,        // bigN+ pushers: big flyer, breaks chestnuts
  burst: 20,
  multCap: 999,
  storeDiv: 32,
  joinMul: 2,                 // each same-colour friend caught in flight multiplies the volley by this
  bankMul: 3, bankMax: 1,     // wall bounce of a first-generation flyer
  recruitKeep: 0.6, recruitMin: 130, genMax: 1, maxRecruits: 7,
  friendPts: 1,
  crowd: 6,                    // more than this many in one loop is too crowded to launch (except in fever)
  finalePts: 5,                // each finale pop is worth this times the stored multiplier
  thornBack: 5,
  dizzyTime: 2.2,
  bunchTime: 9,
  spawnEvery: 0.4,
  perArea: 3700,              // one friend per this many px^2 of arena
  runTime: 76,
  finaleWait: 5,
  feverStreak: 4, feverTime: 7, feverRest: 10, feverCharge: 1.2,
  firstLamps: 3, firstFeverTime: 5,   // festival: the FIRST fever needs 3 shots that caught a friend, in any order
  charges: 3, chargeTime: 3.2, refund: 5,   // festival: 3 ropes; one comes back every chargeTime s, or at once after a shot that gathered `refund` friends
  pow: 0.7,                   // score uses multiplier ^ pow, so one lucky x999 does not decide the run
  streakNeed: 2, streakMax: 9,  // いきおい: shots in a row that gathered streakNeed friends multiply the score
  finaleMin: 14,              // a finale loop with fewer friends than this does not fire
  finaleAuto: 60,
  rescue: 3,                  // until this many good shots, a mixed loop never fails
};

// festival ranks by score (calibrated on bots, see BRIEF)
export const RANKS = [[0, 'みならい'], [30000, 'まつりっこ'], [60000, 'おはやし'], [120000, 'まつりめいじん'], [250000, 'まつりのとのさま'], [500000, 'まつりのかみさま']];

// the three forced lessons: who flies, where it goes, hit your own colour. Positions are [colour, dx from x=188, dy from the middle].
export const LESSONS = [
  { need: 0, say: 'かこむと すくない いろが とぶ', loop: [0, 1, 2, 3], who: [[0, -90, 0], [1, -145, -28], [1, -148, 28], [1, -118, 0]] },
  { need: 2, say: 'おされた はんたいへ とぶ', loop: [0, 1, 2], who: [[0, -40, 0], [1, -92, -28], [1, -92, 28], [0, 40, 24], [0, 90, -24], [0, 140, 24]] },
  { need: 2, say: 'なかまに あてると ×2 ×4！', loop: [0, 1, 2], who: [[0, 0, 40], [1, -26, 100], [1, 26, 100], [0, 24, -20], [0, -24, -68], [0, 24, -116], [1, -90, 20], [1, -90, 64]] },
];

export const STAGES = {
  tut: { time: 999, colors: 2, thorns: 0, events: [] },
  run: { time: 76, colors: 3, colorsLater: 4, thorns: 4, strictGiant: true, events: ['giant', 'bell', 'parade', 'giant'] },
  s1: { time: 60, loops: 8, colors: 3, thorns: 0, events: [], goal: { type: 'pop', n: 110 } },
  s2: { time: 75, loops: 11, colors: 3, thorns: 3, events: ['bell'], goal: { type: 'bell', n: 3 }, moveBell: true, strictBell: true },
  s3: { time: 90, loops: 10, colors: 4, thorns: 3, events: ['giant', 'giant', 'giant', 'giant', 'giant'], goal: { type: 'giant', n: 4 }, strictGiant: true },
};
// latest time each event slot arrives in a festival run, and the pops that call it earlier (player-caused)
export const EVENT_AT = { run: [[12, 90], [27, 280], [42, 480], [57, 660]], s2: [[1, 0]], s3: [[3, 0], [10, 1], [18, 1], [26, 1], [34, 1]] };

function rnd(s) {
  s.rng = (s.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hyp = Math.hypot;

function addWalker(s, c, x, y, vx, vy) {
  const A = s.A;
  const w = {
    id: s.nextId++, c,
    x: clamp(x, A.x0 + R, A.x1 - R), y: clamp(y, A.y0 + R, A.y1 - R),
    vx: vx ?? (rnd(s) - 0.5) * 30, vy: vy ?? (rnd(s) - 0.5) * 30, dizzy: 0, born: s.t, bunch: 0, bunchT: 0, ax: 0, ay: 0, par: 0,
  };
  s.walkers.push(w);
  return w;
}

function addThorn(s) {
  const A = s.A;
  let x = 0, y = 0;
  for (let k = 0; k < 20; k++) {
    x = A.x0 + 40 + rnd(s) * (A.x1 - A.x0 - 80);
    y = A.y0 + 40 + rnd(s) * (A.y1 - A.y0 - 80);
    if (!s.flyers.some(f => hyp(f.x - x, f.y - y) < 90) && !s.thorns.some(t => hyp(t.x - x, t.y - y) < 90)) break;
  }
  s.thorns.push({ id: s.nextId++, x, y, vx: (rnd(s) - 0.5) * 20, vy: (rnd(s) - 0.5) * 20, born: s.t });
}

// the emptiest of a few random spots: keeps the whole screen lively
function emptySpot(s, margin = 34, tries = 7) {
  const A = s.A;
  let bx = 0, by = 0, bd = -1;
  for (let k = 0; k < tries; k++) {
    const x = A.x0 + margin + rnd(s) * (A.x1 - A.x0 - 2 * margin);
    const y = A.y0 + margin + rnd(s) * (A.y1 - A.y0 - 2 * margin);
    let d = 1e9;
    for (const w of s.walkers) { const q = (w.x - x) ** 2 + (w.y - y) ** 2; if (q < d) d = q; }
    if (d > bd) { bd = d; bx = x; by = y; }
  }
  return [bx, by];
}

// a small clump of 1 to 3 of one colour, the colour that is rarest on the field
function spawnClump(s, inside = false) {
  const nc = s.nc;
  const counts = Array(nc).fill(0);
  for (const w of s.walkers) if (!w.par) counts[w.c]++;
  let c = (rnd(s) * nc) | 0;
  if (rnd(s) < 0.55) c = counts.indexOf(Math.min(...counts));
  let home = 0; for (const w of s.walkers) if (!w.par) home++;
  const size = (home < s.herdMax * 0.75 ? 2 : 1) + ((rnd(s) * 3) | 0);
  const [x, y] = emptySpot(s);
  for (let i = 0; i < size && s.walkers.length < s.herdMax + (inside ? 0 : 2); i++) addWalker(s, c, x + (rnd(s) - 0.5) * 30, y + (rnd(s) - 0.5) * 30);
  s.ev.push({ t: 'spawn', x, y, c });
}

function scene(s) {
  const yc = (s.A.y0 + s.A.y1) / 2 + 30;
  s.walkers = []; s.flyers = []; s.vols = {};
  for (const [col, dx, dy] of LESSONS[s.lesson].who) addWalker(s, col, 188 + dx, yc + dy, 0, 0);
}

export function createGame(seed = 1, mode = 'run', opts = {}) {
  const cfg = STAGES[mode];
  const W = opts.W || 375, H = opts.H || 549;
  const A = arenaFor(W, H);
  const herdMax = Math.round((A.x1 - A.x0) * (A.y1 - A.y0) / T.perArea);
  const s = {
    seed, mode, cfg, nc: cfg.colors, W, H, A, herdMax, reach: mode === 'tut' ? 0.75 : Math.sqrt((A.y1 - A.y0) / (A.x1 - A.x0 + 94)),   // tall phones: flyers go farther rule: opts.rule || 'few',
    rng: (seed * 2654435761) | 0, step: 0, t: 0, nextId: 1,
    phase: 'play', win: false, score: 0, pops: 0, joins: 0, banks: 0,
    walkers: [], flyers: [], vols: {}, nextVol: 1,
    bell: null, giant: null, evIdx: 0, giants: 0, bells: 0, combos: 0,
    fever: 0, feverRest: 0, fevers: 0,
    path: null, len: 0, drawing: false, spent: false, pointer: null,
    spawnT: 0, finaleT: 0, finaleShot: false, overT: 0, ev: [],
    finaleMult: 3, bestMult: 1, loopsLeft: (cfg.loops || 0) + (cfg.moveBell ? Math.round((Math.sqrt((A.y1 - A.y0) / (A.x1 - A.x0 + 94)) - 1) * 20) : 0), peak: [], /* more loops on tall phones: bells are farther apart */ shots: 0, ties: 0, ropes: T.charges, ropeT: 0, good: 0, streak: 0, lamps: 0, first: mode === 'run' || mode === 's1', thorns: [], thornWait: 0,
  };
  for (let i = 0; i < 4; i++) rnd(s);
  if (mode === 'tut') { s.lesson = opts.lesson || 0; s.tutWait = 0; s.tutOk = false; scene(s); }
  else while (s.walkers.length < herdMax) spawnClump(s, true);
  for (const w of s.walkers) w.born = -1;
  for (let i = 0; i < (cfg.thorns || 0); i++) addThorn(s);
  s.ev = [];
  return s;
}

export function cloneState(s) {
  const o = { ...s };
  o.peak = s.peak.slice();
  o.walkers = s.walkers.map(w => ({ ...w }));
  o.flyers = s.flyers.map(f => ({ ...f }));
  o.bell = s.bell ? { ...s.bell } : null;
  o.giant = s.giant ? { ...s.giant } : null;
  o.thorns = s.thorns.map(t => ({ ...t }));
  o.vols = {};
  for (const k in s.vols) o.vols[k] = { ...s.vols[k] };
  o.path = s.path ? s.path.map(p => [p[0], p[1]]) : null;
  o.ev = [];
  return o;
}

export function inPoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

const cen = list => { let x = 0, y = 0; for (const w of list) { x += w.x; y += w.y; } return [x / list.length, y / list.length]; };

// THE RULE: the colour with the fewest in the loop flies out, everyone else squeezes.
export function classify(inside, rule = 'few', anyway = false) {
  const total = inside.length;
  if (!total) return { kind: 'none', total };
  const by = [[], [], [], []];
  for (const w of inside) by[w.c].push(w);
  const groups = by.filter(g => g.length);
  if (groups.length === 1) return total >= 3 ? { kind: 'bunch', total } : { kind: 'tickle', total };
  if (total < 3 && !anyway) return { kind: 'tickle', total };
  const sizes = groups.map(g => g.length), m = Math.min(...sizes), M = Math.max(...sizes);
  if (rule === 'exact') {       // round 1 rule, loosened: two colours, one or two odd ones
    if (groups.length !== 2 || m > 2 || (m === M && !anyway)) return { kind: 'tie', total };
  } else if (m === M && !anyway) return { kind: 'tie', total };
  const [cx, cy] = cen(inside);
  const far = w => hyp(w.x - cx, w.y - cy);
  let pick = null;
  for (const g of groups) if (g.length === m) for (const w of g) if (!pick || far(w) > far(pick)) pick = w;
  const odds = by[pick.c].slice().sort((a, b) => far(b) - far(a)).slice(0, 2);
  const pushers = inside.filter(w => !odds.includes(w));
  return { kind: 'shot', total, odds, pushers, n: pushers.length };
}

export function aim(odd, pushers) {
  if (!pushers.length) return { dx: 0, dy: -1, cx: odd.x, cy: odd.y };
  const [cx, cy] = cen(pushers);
  const dx = odd.x - cx, dy = odd.y - cy, d = hyp(dx, dy);
  if (d < 3) return { dx: 0, dy: -1, cx, cy };
  return { dx: dx / d, dy: dy / d, cx, cy };
}

export const rangeFor = n => T.range0 + T.rangeStep * Math.min(n, T.rangeMax);
const radiusFor = n => (n >= T.bigN ? T.radiusBig : T.radius);

export const rescuing = s => (s.mode === 'run' || s.mode === 's1') && s.good < T.rescue;
export const hasRope = s => s.mode !== 'run' || s.phase !== 'play' || s.ropes >= 1;

function willShoot(s, inside) {
  const learning = rescuing(s);
  const anyway = s.fever > 0 || (learning && inside.length >= 3) || (s.first && inside.length >= 2);
  let c = classify(inside, s.rule, anyway);
  if (c.kind === 'shot' && inside.filter(w => !w.par).length > T.crowd && !(s.fever > 0) && !s.first && !learning) c = { kind: 'crowd', total: c.total };
  if (s.first && inside.length >= 1 && c.kind !== 'shot') {      // the very first loop never fails
    const [cx, cy] = cen(inside);
    const odd = inside.slice().sort((a, b) => hyp(b.x - cx, b.y - cy) - hyp(a.x - cx, a.y - cy))[0];
    const pushers = inside.filter(w => w !== odd);
    c = { kind: 'shot', total: inside.length, odds: [odd], pushers, n: pushers.length };
  }
  return c;
}

// what would happen if the loop closed now (used by the page's live preview)
export function preview(s, path) {
  if (!path || path.length < 3) return { kind: 'none', total: 0, ids: [] };
  const inside = s.walkers.filter(w => !(w.dizzy > 0) && inPoly(w.x, w.y, path));
  if (s.phase === 'finale') return { kind: !inside.length ? 'none' : inside.length < T.finaleMin ? 'small' : 'finale', total: inside.length, ids: inside.map(w => w.id) };
  const c = willShoot(s, inside);
  c.ids = inside.map(w => w.id);
  if (c.kind === 'shot') c.dirs = c.odds.map(o => aim(o, c.pushers));
  return c;
}

function newVol(s, n) {
  const id = s.nextVol++;
  s.vols[id] = { id, mult: 1, count: 0, alive: 0, recruits: 0, joins: 0, banks: 0, t: s.t, n, finale: false };
  return s.vols[id];
}

function launch(s, w, dx, dy, vol, gen, left, r, extra) {
  s.flyers.push({ id: w.id, c: w.c, x: w.x, y: w.y, dx, dy, gen, vol: vol.id, left, r, age: 0, banks: 0, big: false, giant: false, stuck: false, ...extra });
  vol.alive++;
}

const mulUp = (vol, k) => { vol.mult = Math.min(T.multCap, vol.mult * k); };

function award(s, vol, base = 1) {
  const pts = base * (vol.finale ? vol.mult : Math.round(vol.mult ** T.pow) * (s.fever > 0 ? 2 : 1) * (1 + s.streak));      // the finale pays the shown x in full
  s.score += pts; s.pops++; vol.count++;
  return pts;
}

function popWalker(s, w, vol) {
  const i = s.walkers.indexOf(w);
  if (i < 0) return;
  s.walkers.splice(i, 1);
  const pts = award(s, vol, vol.finale ? T.finalePts : 1);
  s.ev.push({ t: 'pop', x: w.x, y: w.y, c: w.c, chain: vol.count, pts });
}

function recruit(s, w, vol, dx, dy, gen, left) {
  const i = s.walkers.indexOf(w);
  if (i < 0) return false;
  s.walkers.splice(i, 1);
  vol.recruits++; vol.joins++; s.joins++;
  mulUp(vol, T.joinMul);
  const pts = award(s, vol);
  const m = hyp(dx, dy) || 1;
  launch(s, w, dx / m, dy / m, vol, gen, left, 15);
  s.ev.push({ t: 'join', x: w.x, y: w.y, c: w.c, chain: vol.joins, mult: vol.mult, pts });
  return true;
}

function bunchUp(s, list, ax, ay) {
  const id = s.nextId++;
  list.forEach((w, i) => {
    const a = i * 2.4, r = 9 * Math.sqrt(i);
    w.bunch = id; w.bunchT = T.bunchTime; w.ax = ax + Math.cos(a) * r; w.ay = ay + Math.sin(a) * r; w.dizzy = 0; w.par = 0;
  });
}

function resolve(s, poly) {
  const inside = s.walkers.filter(w => !(w.dizzy > 0) && inPoly(w.x, w.y, poly));
  const P = poly.map(p => [p[0], p[1]]);
  if (s.phase === 'finale') {
    if (s.finaleShot) return;
    if (inside.length < T.finaleMin) { s.ev.push({ t: 'loop', kind: inside.length ? 'small' : 'none', poly: P, total: inside.length }); return; }
    fireFinale(s, inside, P);
    return;
  }
  if (s.mode === 'tut') {
    if (s.flyers.length || s.tutWait > 0) return;
    const k = classify(inside);
    if (k.kind !== 'shot' || k.odds[0].c !== 0) { s.ev.push({ t: 'loop', kind: k.kind === 'shot' ? 'wrong' : k.kind, poly: P, total: inside.length }); return; }
  }
  if (s.first && inside.length < 2 && s.walkers.length >= 3) {     // tutorial forgiveness: the first stroke scoops the nearest friends
    const [px, py] = cen(P.map(q => ({ x: q[0], y: q[1] })));
    for (const w of s.walkers.slice().sort((a, b) => hyp(a.x - px, a.y - py) - hyp(b.x - px, b.y - py))) { if (inside.length >= 4) break; if (!inside.includes(w)) inside.push(w); }
  }
  const c = s.mode === 'tut' ? classify(inside) : willShoot(s, inside);
  const costs = c.kind === 'shot' || c.kind === 'bunch' || c.kind === 'tie' || c.kind === 'crowd';
  if (costs && c.kind !== 'bunch' && !hasRope(s)) { s.ev.push({ t: 'loop', kind: 'norope', poly: P, total: c.total }); return; }
  if (costs && c.kind !== 'bunch' && s.mode === 'run' && !rescuing(s)) s.ropes--;      // tying a bunch is free: it is a setup
  s.ev.push({ t: 'loop', kind: c.kind, poly: P, total: c.total, n: c.n || 0 });
  if (s.cfg.loops && (c.kind === 'shot' || c.kind === 'bunch' || c.kind === 'tie' || c.kind === 'crowd')) s.loopsLeft--;
  if (c.kind === 'shot') {
    const dirs = c.odds.map(o => aim(o, c.pushers));
    s.first = false;
    const n = c.n, vol = newVol(s, n);
    const [ox, oy] = cen(c.odds);
    for (const f of c.pushers) {
      s.walkers.splice(s.walkers.indexOf(f), 1);
      s.score += T.friendPts; s.pops++; vol.count++;
      s.ev.push({ t: 'squeeze', x: f.x, y: f.y, c: f.c, tx: ox, ty: oy });
    }
    c.odds.forEach((o, i) => {
      s.walkers.splice(s.walkers.indexOf(o), 1);
      launch(s, o, dirs[i].dx, dirs[i].dy, vol, 0, rangeFor(n) * s.reach, radiusFor(n), { big: n >= T.bigN });
      s.ev.push({ t: 'launch', x: o.x, y: o.y, c: o.c, n, dx: dirs[i].dx, dy: dirs[i].dy, twin: c.odds.length > 1 });
    });
    s.shots++;
  } else if (c.kind === 'bunch') {
    const [cx, cy] = cen(inside);
    bunchUp(s, inside, cx, cy);
    s.ev.push({ t: 'bunch', x: cx, y: cy, c: inside[0].c, total: inside.length });
  } else if (c.kind === 'tie' || c.kind === 'crowd') {   // no launch: they bonk heads and stand dizzy (a still target)
    const [cx, cy] = cen(inside);
    s.ties++;
    if (s.streak) { s.ev.push({ t: 'streakEnd', n: s.streak }); s.streak = 0; }
    for (const w of inside) { w.x = cx + (w.x - cx) * 0.75; w.y = cy + (w.y - cy) * 0.75; w.vx = w.vy = 0; w.dizzy = T.dizzyTime; w.bunch = 0; w.par = 0; }
    s.ev.push({ t: c.kind, x: cx, y: cy, total: inside.length });
  } else if (c.kind === 'tickle') {
    for (const w of inside) { w.vx = (rnd(s) - 0.5) * 120; w.vy = -60; }
    const [cx, cy] = cen(inside);
    s.ev.push({ t: 'tickle', x: cx, y: cy, total: inside.length });
  }
}

function fireFinale(s, inside, P) {
  s.finaleShot = true;
  const [cx, cy] = cen(inside);
  const list = inside.slice().sort((a, b) => hyp(a.x - cx, a.y - cy) - hyp(b.x - cx, b.y - cy)).slice(0, 44);
  const vol = newVol(s, list.length); vol.finale = true; vol.mult = s.finaleMult;
  s.ev.push({ t: 'loop', kind: 'finale', poly: P, total: list.length });
  list.forEach((w, i) => {
    s.walkers.splice(s.walkers.indexOf(w), 1);
    let dx = w.x - cx, dy = w.y - cy, d = hyp(dx, dy);
    if (d < 2) { const a = (i / list.length) * Math.PI * 2; dx = Math.cos(a); dy = Math.sin(a); d = 1; }
    launch(s, w, dx / d, dy / d, vol, 0, 520, T.radiusBig, { big: true });
    award(s, vol, T.finalePts);
  });
  s.ev.push({ t: 'finale', x: cx, y: cy, total: list.length, mult: vol.mult });
}

function finishVol(s, vol) {
  s.bestMult = Math.max(s.bestMult, vol.finale ? 1 : vol.mult);
  const tier = vol.finale || (vol.mult >= 999 && vol.count >= 64) || vol.count >= 96 ? 3 : vol.count >= 24 || vol.mult >= 32 ? 2 : 1;
  if (!vol.finale && s.mode !== 'tut') {
    if (vol.joins >= 1) s.good++;
    if (vol.joins >= T.streakNeed) { if (s.streak < T.streakMax) s.streak++; s.ev.push({ t: 'streak', n: s.streak }); }
    else if (s.streak) { s.ev.push({ t: 'streakEnd', n: s.streak }); s.streak = 0; }
    if (s.mode === 'run' && vol.joins >= T.refund && s.ropes < T.charges) { s.ropes++; s.ev.push({ t: 'refund' }); }
    // the stored finale multiplier grows with how GOOD each shot was, not with how many shots there were
    const gain = Math.floor(vol.mult / T.storeDiv);
    if (gain) { s.finaleMult = Math.min(T.multCap, s.finaleMult + gain); s.ev.push({ t: 'store', gain, total: s.finaleMult }); }
    const g = s.cfg.goal;
    if (vol.mult >= (g?.type === 'combo' ? g.mult : 16)) s.combos++;
    s.peak.push(vol.mult);
    // the first fever of a festival: lanterns that never go out. Later ones need the streak.
    const first = s.mode === 'run' && s.fevers === 0;
    if (first && vol.joins >= 1 && s.lamps < T.firstLamps) { s.lamps++; s.ev.push({ t: 'lamp', n: s.lamps }); }
    if ((first ? s.lamps >= T.firstLamps : s.streak >= T.feverStreak) && s.fever <= 0 && s.feverRest <= 0 && s.phase === 'play') {
      s.fever = first ? T.firstFeverTime : T.feverTime; s.fevers++; s.ev.push({ t: 'fever' });
    }
  }
  if (s.mode === 'tut') { s.tutOk = vol.joins >= LESSONS[s.lesson].need; s.tutWait = 1.1; if (!s.tutOk) s.ev.push({ t: 'tutMiss' }); }
  s.ev.push({ t: 'volley', count: vol.count, mult: vol.mult, tier, finale: vol.finale, joins: vol.joins });
  delete s.vols[vol.id];
}

export function act(s, cmd) {
  if (cmd.type === 'restart') return createGame(cmd.seed ?? s.seed + 1, cmd.mode ?? s.mode, { rule: s.rule, W: s.W, H: s.H });
  if (s.phase === 'over') return s;
  const p = [clamp(cmd.x ?? 0, 0, s.W), clamp(cmd.y ?? 0, 0, s.H)];
  if (cmd.type === 'down') {
    s.drawing = true; s.spent = false; s.path = [p]; s.len = 0; s.pointer = p;
    s.ev.push({ t: 'down', x: p[0], y: p[1] });
  } else if (cmd.type === 'move') {
    if (!s.drawing || s.spent) { if (s.drawing) s.pointer = p; return s; }
    s.pointer = p;
    const last = s.path[s.path.length - 1];
    let d = hyp(p[0] - last[0], p[1] - last[1]);
    if (d < 4) return s;
    const rope = ropeOf(s);
    let q = p;
    if (s.len + d > rope) { const k = (rope - s.len) / d; q = [last[0] + (p[0] - last[0]) * k, last[1] + (p[1] - last[1]) * k]; d = rope - s.len; }
    s.path.push(q); s.len += d;
    const start = s.path[0];
    if (s.len > 110 && hyp(q[0] - start[0], q[1] - start[1]) < 22) return close(s, s.path);
    const sub = crossing(s.path);
    if (sub && s.walkers.some(w => !(w.dizzy > 0) && inPoly(w.x, w.y, sub))) return close(s, sub);
    if (s.len >= rope - 0.5) return close(s, s.path);
  } else if (cmd.type === 'up') {
    if (s.drawing && !s.spent && s.len > 60) resolve(s, s.path);
    else if (s.drawing && !s.spent) s.ev.push({ t: 'cancel' });
    s.drawing = false; s.path = null; s.len = 0; s.pointer = null;
  }
  return s;
}

export const ropeOf = s => (s.phase === 'finale' ? T.ropeFinal : s.fever > 0 ? T.ropeFever : s.cfg.rope || T.rope);

function close(s, poly) {
  resolve(s, poly);
  s.spent = true; s.path = null; s.len = 0;
  return s;
}

function crossing(P) {
  const n = P.length;
  if (n < 6) return null;
  const a = P[n - 2], b = P[n - 1];
  let acc = 0;
  for (let i = n - 3; i >= 1; i--) {
    const c = P[i - 1], d = P[i];
    acc += hyp(P[i + 1][0] - d[0], P[i + 1][1] - d[1]);
    if (acc < 100) continue;
    const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
    if (Math.abs(den) < 1e-6) continue;
    const u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
    const v = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return P.slice(i, n - 1);
  }
  return null;
}

function moveThorns(s, dt) {
  const A = s.A;
  for (const t of s.thorns) {
    t.x += t.vx * dt; t.y += t.vy * dt;
    if (t.x < A.x0 + 20 || t.x > A.x1 - 20) t.vx = -t.vx;
    if (t.y < A.y0 + 20 || t.y > A.y1 - 20) t.vy = -t.vy;
  }
  if (s.phase === 'play' && s.thorns.length < (s.cfg.thorns || 0)) {
    s.thornWait += dt;
    if (s.thornWait >= T.thornBack) { s.thornWait = 0; addThorn(s); s.ev.push({ t: 'thorn' }); }
  }
}

function moveWalkers(s, dt) {
  const list = s.walkers, n = list.length, A = s.A;
  for (const w of list) {
    if (w.dizzy > 0) { w.dizzy -= dt; continue; }
    if (w.bunchT > 0) {
      w.bunchT -= dt;
      w.x += (w.ax - w.x) * Math.min(1, 7 * dt); w.y += (w.ay - w.y) * Math.min(1, 7 * dt);
      w.vx = w.vy = 0;
      if (w.bunchT <= 0) w.bunch = 0;
      continue;
    }
    if (w.par) continue;
    w.vx += (rnd(s) - 0.5) * 120 * dt;
    w.vy += (rnd(s) - 0.5) * 120 * dt;
  }
  // everyone keeps a little room, so the herd stays mixed and spread over the whole screen
  for (let i = 0; i < n; i++) {
    const a = list[i];
    if (a.bunch || a.dizzy > 0 || a.par) continue;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const b = list[j];
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      const room = a.c === b.c ? 32 : 40;
      if (d2 < room * room) {
        const d = Math.sqrt(d2) || 1, push = (room - d) * 2 * dt;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
      }
    }
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const w = list[i];
    if (w.bunch || w.dizzy > 0) continue;
    if (w.par) {
      w.x += w.vx * dt;
      if (w.x < A.x0 - 40 || w.x > A.x1 + 40) list.splice(i, 1);
      continue;
    }
    const v = hyp(w.vx, w.vy);
    if (v > T.walk) { const k = Math.max(T.walk / v, 1 - 3 * dt); w.vx *= k; w.vy *= k; }
    w.x += w.vx * dt; w.y += w.vy * dt;
    if (w.x < A.x0 + R) { w.x = A.x0 + R; w.vx = Math.abs(w.vx); }
    if (w.x > A.x1 - R) { w.x = A.x1 - R; w.vx = -Math.abs(w.vx); }
    if (w.y < A.y0 + R) { w.y = A.y0 + R; w.vy = Math.abs(w.vy); }
    if (w.y > A.y1 - R) { w.y = A.y1 - R; w.vy = -Math.abs(w.vy); }
  }
}

function launchGiant(s, vol, dx, dy) {
  const g = s.giant; s.giant = null; s.giants++;
  mulUp(vol, 4);
  vol.joins += 3; s.joins += 3;
  launch(s, { id: s.nextId++, c: g.c, x: g.x, y: g.y }, dx, dy, vol, 0, 900, 40, { big: true, giant: true });
  s.ev.push({ t: 'giantGo', x: g.x, y: g.y, c: g.c, mult: vol.mult });
}

function moveFlyers(s, dt) {
  const list = s.flyers, A = s.A;
  for (let i = 0; i < list.length; i++) {
    const f = list[i];
    const vol = s.vols[f.vol];
    const v = T.flySpeed * (f.giant ? 0.75 : 1) * (f.left < 80 ? 0.45 + 0.55 * (f.left / 80) : 1);
    const d = v * dt;
    f.x += f.dx * d; f.y += f.dy * d; f.left -= d; f.age += dt;
    let bounced = false;
    if (f.x < A.x0 + f.r) { f.x = A.x0 + f.r; f.dx = Math.abs(f.dx); bounced = true; }
    if (f.x > A.x1 - f.r) { f.x = A.x1 - f.r; f.dx = -Math.abs(f.dx); bounced = true; }
    if (f.y < A.y0 + f.r) { f.y = A.y0 + f.r; f.dy = Math.abs(f.dy); bounced = true; }
    if (f.y > A.y1 - f.r) { f.y = A.y1 - f.r; f.dy = -Math.abs(f.dy); bounced = true; }
    if (bounced) {
      let bank = false;
      if (f.gen === 0 && f.banks < T.bankMax && !vol.finale) { f.banks++; f.banked = true; bank = true; }
      s.ev.push({ t: 'bounce', x: f.x, y: f.y, bank, mult: vol.mult });
    }
    for (let k = s.walkers.length - 1; k >= 0; k--) {
      const w = s.walkers[k];
      if (!w) continue;
      const dx = w.x - f.x, dy = w.y - f.y, rr = f.r + R;
      if (dx * dx + dy * dy > rr * rr) continue;
      const dd = hyp(dx, dy) || 1;
      const same = w.c === f.c && !vol.finale;
      if (same && f.banked && vol.recruits < T.maxRecruits) {   // かべドン: the first friend caught after a wall counts twice
        f.banked = false; vol.banks++; s.banks++; mulUp(vol, T.bankMul);
        s.ev.push({ t: 'bank', x: w.x, y: w.y, mult: vol.mult });
      }
      if (same && w.bunch) {                       // いっせい: the whole bunch joins at once
        const gang = s.walkers.filter(o => o.bunch === w.bunch);
        s.ev.push({ t: 'allJoin', x: w.x, y: w.y, c: w.c, n: gang.length });
        gang.forEach((o, gi) => {
          if (vol.recruits < T.maxRecruits) {
            const a = Math.atan2(f.dy, f.dx) + (gi - (gang.length - 1) / 2) * 0.55;
            recruit(s, o, vol, Math.cos(a), Math.sin(a), Math.min(T.genMax, f.gen + 1), Math.max(T.recruitMin, f.left * T.recruitKeep));
          } else popWalker(s, o, vol);
        });
        k = Math.min(k, s.walkers.length);
      } else if (same && f.gen < T.genMax && vol.recruits < T.maxRecruits) {
        recruit(s, w, vol, dx / dd + f.dx * 0.9, dy / dd + f.dy * 0.9, f.gen + 1, Math.max(T.recruitMin, f.left * T.recruitKeep));
      } else if (s.rule === 'onlyOwn' && w.c !== f.c && !vol.finale) {
        w.x += (dx / dd) * 6; w.y += (dy / dd) * 6;
      } else popWalker(s, w, vol);
    }
    for (let k = s.thorns.length - 1; k >= 0; k--) {
      const th = s.thorns[k];
      if (f.left > 0 && hyp(th.x - f.x, th.y - f.y) < f.r + 9) {
        s.thorns.splice(k, 1);
        if (f.big) { s.score += 10 * Math.round(vol.mult ** T.pow); s.ev.push({ t: 'smash', x: th.x, y: th.y }); }
        else { f.left = 0; f.stuck = true; s.ev.push({ t: 'stuck', x: th.x, y: th.y }); }
      }
    }
    const g = s.giant;
    if (g && f.left > 0 && !vol.finale && hyp(g.x - f.x, g.y - f.y) < f.r + g.r && f.id !== g.last) {
      g.last = f.id; g.hits++;
      if (f.c === g.c || (g.hits >= 3 && !s.cfg.strictGiant)) launchGiant(s, vol, f.dx, f.dy);
      else {
        const nx = (f.x - g.x), ny = (f.y - g.y), m = hyp(nx, ny) || 1, dot = f.dx * nx / m + f.dy * ny / m;
        if (dot < 0) { f.dx -= 2 * dot * nx / m; f.dy -= 2 * dot * ny / m; }
        s.ev.push({ t: 'giantHit', x: g.x, y: g.y, left: 3 - g.hits });
      }
    }
    const b = s.bell;
    if (b && b.cool <= 0 && f.left > 0 && !vol.finale && (!s.cfg.strictBell || f.c === b.c) && hyp(b.x - f.x, b.y - f.y) < f.r + b.r) {
      b.cool = 7; s.bells++; mulUp(vol, 2);
      if (s.cfg.moveBell) {          // the bell flies to another place: each ring asks for a new angle
        const spots = [[0.2, 0.1], [0.82, 0.5], [0.18, 0.62], [0.75, 0.9], [0.5, 0.45]];
        const [u, v] = spots[s.bells % spots.length];
        s.ev.push({ t: 'bellMove', x: b.x, y: b.y });
        b.x = A.x0 + u * (A.x1 - A.x0); b.y = A.y0 + 10 + v * (A.y1 - A.y0 - 30); b.cool = 1; b.c = (b.c + 1) % s.nc;
      }
      const gang = s.walkers.filter(w => w.c === f.c && !(w.dizzy > 0));
      if (gang.length) bunchUp(s, gang.slice(0, 9), b.x, b.y + 90);
      s.ev.push({ t: 'bell', x: b.x, y: b.y, c: f.c, n: gang.length });
    }
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i];
    if (f.left > 0) continue;
    list.splice(i, 1);
    const vol = s.vols[f.vol];
    const br = f.stuck ? 0 : f.giant ? 80 : f.gen ? 28 : T.burst;
    s.ev.push({ t: 'land', x: f.x, y: f.y, c: f.c, r: br });
    for (let k = s.walkers.length - 1; k >= 0; k--) {
      const w = s.walkers[k];
      if (hyp(w.x - f.x, w.y - f.y) < br) popWalker(s, w, vol);
    }
    award(s, vol);
    if (--vol.alive === 0) finishVol(s, vol);
  }
}

function startEvent(s, kind) {
  const A = s.A;
  let newcomer = -1;
  if (kind === 'parade' && s.cfg.colorsLater && s.nc < s.cfg.colorsLater) { newcomer = s.nc; s.nc = s.cfg.colorsLater; }   // green arrives as a parade
  const nc = s.nc;
  const counts = Array(nc).fill(0);
  for (const w of s.walkers) counts[w.c]++;
  const c = counts.indexOf(Math.max(...counts));
  if (kind === 'giant') {
    if (s.giant) return;
    const [x, y] = emptySpot(s, 56, 10);
    s.giant = { x, y, c, r: 38, hits: 0, born: s.t, last: -1 };
    for (const w of s.walkers) { const dx = w.x - x, dy = w.y - y, d = hyp(dx, dy) || 1; if (d < 62) { w.x = clamp(x + dx / d * 62, A.x0 + R, A.x1 - R); w.y = clamp(y + dy / d * 62, A.y0 + R, A.y1 - R); } }
  } else if (kind === 'bell') {
    s.bell = { x: A.x0 + 60 + rnd(s) * (A.x1 - A.x0 - 120), y: A.y0 + 30, r: s.cfg.strictBell ? 30 : 24, cool: 0, born: s.t, c };
  } else if (kind === 'parade') {
    const dir = rnd(s) < 0.5 ? 1 : -1, y = A.y0 + (A.y1 - A.y0) * (0.3 + rnd(s) * 0.45), col = newcomer >= 0 ? newcomer : (rnd(s) * nc) | 0;
    for (let i = 0; i < 10; i++) {
      const w = addWalker(s, col, A.x0 + R, y, 34 * dir, 0);
      w.x = (dir > 0 ? A.x0 + 190 : A.x1 - 190) - dir * i * 30; w.y = y + Math.sin(i * 0.9) * 9; w.par = 1;
    }
  }
  s.ev.push({ t: 'event', kind, c, newcomer });
}

function events(s) {
  const at = EVENT_AT[s.mode], list = s.cfg.events;
  if (!at || s.evIdx >= list.length) return;
  const [latest, pops] = at[s.evIdx];
  const prev = s.evIdx ? s.evAt || 0 : -99;
  if (s.t >= latest || (pops && s.pops >= pops && s.t - prev > (s.mode === 's3' ? 3 : 11))) {
    if (list[s.evIdx] === 'giant' && s.giant) return;
    startEvent(s, list[s.evIdx]);
    s.evIdx++; s.evAt = s.t;
  }
}

export function goalLeft(s) {
  const g = s.cfg.goal;
  if (!g) return 0;
  if (g.type === 'pop') return Math.max(0, g.n - s.pops);
  if (g.type === 'combo') return Math.max(0, g.n - s.combos);
  if (g.type === 'bell') return Math.max(0, g.n - s.bells);
  return Math.max(0, g.n - s.giants);
}

function startFinale(s) {
  s.phase = 'finale'; s.finaleT = 0; s.fever = 0;
  s.drawing = false; s.path = null; s.len = 0;
  s.thorns = []; s.giant = null; s.bell = null;
  for (const w of s.walkers) { w.dizzy = 0; w.par = 0; w.bunch = 0; w.bunchT = 0; }
  while (s.walkers.length < s.herdMax + 26) addWalker(s, (rnd(s) * s.nc) | 0, ...emptySpot(s, 30, 4));
  s.ev.push({ t: 'finaleStart', mult: s.finaleMult });
}

export function step(s) {
  if (s.phase !== 'over') {
    s.step++; s.t += DT;
    const slow = s.drawing && !s.spent ? T.slow : 1;
    if (s.mode === 'tut') {
      moveFlyers(s, DT * slow);
      if (s.tutWait > 0 && !s.flyers.length) {
        s.tutWait -= DT;
        if (s.tutWait <= 0) {
          if (s.tutOk) s.lesson++;
          if (s.lesson >= LESSONS.length) { s.lesson = LESSONS.length - 1; s.phase = 'over'; s.win = true; s.ev.push({ t: 'tutDone' }); }
          else { scene(s); s.ev.push({ t: 'lesson', n: s.lesson, again: !s.tutOk }); }
          s.tutOk = false;
        }
      }
      const e = s.ev; s.ev = [];
      return e;
    }
    const wdt = DT * (s.phase === 'finale' && !s.finaleShot ? 0.1 : slow);
    moveWalkers(s, wdt);
    moveThorns(s, wdt);
    moveFlyers(s, DT * slow);
    if (s.bell && s.bell.cool > 0) s.bell.cool -= wdt;
    if (s.phase === 'play') {
      if (s.ropes < T.charges) { s.ropeT += DT; if (s.ropeT >= (s.fever > 0 ? T.feverCharge : T.chargeTime)) { s.ropes++; s.ropeT = 0; } } else s.ropeT = 0;
      if (s.fever > 0) { s.fever -= DT * slow; if (s.fever <= 0) s.feverRest = T.feverRest; }
      else if (s.feverRest > 0) s.feverRest -= DT;
      events(s);
      s.spawnT -= DT;              // refills keep their own clock, so the screen never thins out while drawing
      let home = 0; for (const w of s.walkers) if (!w.par) home++;
      if (home < s.herdMax && s.spawnT <= 0) { spawnClump(s); s.spawnT = home < s.herdMax * 0.75 ? 0.1 : T.spawnEvery; }
      if (s.cfg.goal && goalLeft(s) === 0 && !s.flyers.length) { s.win = true; s.ev.push({ t: 'goal' }); startFinale(s); }
      else if ((s.t >= s.cfg.time - 1e-9 || (s.cfg.loops && s.loopsLeft <= 0)) && !s.flyers.length) {
        if (s.mode === 'run') { s.win = true; startFinale(s); }
        else { s.phase = 'over'; s.win = false; s.ev.push({ t: 'over', win: false }); }
      }
    } else if (s.phase === 'finale') {
      if (!s.finaleShot) {
        s.finaleT += DT;
        if (s.finaleT >= T.finaleWait && s.walkers.length && !(s.drawing && !s.spent)) {
          const w = s.walkers[(rnd(s) * s.walkers.length) | 0];     // nobody drew: the run still ends with a burst
          const inside = s.walkers.filter(o => hyp(o.x - w.x, o.y - w.y) < T.finaleAuto);
          fireFinale(s, inside, circle(s, w.x, w.y, T.finaleAuto));
        }
      } else if (!s.flyers.length) {
        s.overT += DT;
        if (s.overT > 0.9) { s.phase = 'over'; s.ev.push({ t: 'over', win: true }); }
      }
    }
  }
  const e = s.ev; s.ev = [];
  return e;
}

export function circle(s, cx, cy, r, n = 28, a0 = 0) {
  const P = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    P.push([clamp(cx + Math.cos(a) * r, 2, s.W - 2), clamp(cy + Math.sin(a) * r, s.A.y0 - 6, s.H - 2)]);
  }
  return P;
}

// rounded hull around a set of creatures: the loop a careful player would draw
export function hullAround(s, members, margin = 18) {
  const pts = [];
  for (const m of members) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pts.push([clamp(m.x + Math.cos(a) * margin, 1, s.W - 1), clamp(m.y + Math.sin(a) * margin, s.A.y0 - 8, s.H - 1)]);
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop();
  return lo.concat(up);
}

export function perimeter(P) {
  let L = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; L += hyp(a[0] - b[0], a[1] - b[1]); }
  return L;
}
