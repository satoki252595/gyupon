// What tools/shots.mjs photographs. `setup(page, size)` runs after the title was tapped (unless
// `play: false`) with the sim frozen: use __dbg.act() and __dbg.step(n) to get to the moment.
// `data` goes into the save before the page starts.

/** Draw a loop that gives `what`, up to share `part` of its length; true when one was found. */
const draw = (p, what, part = 1, tries = 400) =>
  p.evaluate(([what, part, tries]) => {
    const d = window.__dbg;
    for (let i = 0; i < tries; i++) {
      const P = d.find(what);
      if (!P) { d.step(20); continue; }
      const n = Math.max(3, Math.floor(P.length * part));
      d.act({ type: 'down', x: P[0][0], y: P[0][1] });
      for (let k = 1; k < n; k++) {
        const [x0, y0] = P[k - 1], [x1, y1] = P[k], m = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8);
        for (let j = 1; j <= m; j++) d.act({ type: 'move', x: x0 + ((x1 - x0) * j) / m, y: y0 + ((y1 - y0) * j) / m });
        if (!d.raw().drawing || d.raw().spent) break;
      }
      return true;
    }
    return false;
  }, [what, part, tries]);
/** The same, but the loop must still be open: a shorter part is drawn when it closed itself. */
const aim = async (p, what) => {
  for (const part of [0.86, 0.74, 0.62, 0.5]) {
    await draw(p, what, part, 12);
    await step(p, 2);
    if (await p.evaluate(() => { const s = window.__dbg.raw(); return s.drawing && !s.spent; })) return;
    await p.evaluate(() => { const d = window.__dbg; d.act({ type: 'up' }); for (let i = 0; i < 600 && d.raw().flyers.length; i++) d.step(1); d.step(50); });
  }
};
const up = (p) => p.evaluate(() => window.__dbg.act({ type: 'up' }));
const step = (p, n) => p.evaluate((n) => void window.__dbg.step(n), n);
/** Let a bot play for `n` ticks, or until `until` is true in the page. */
const bot = (p, name, n, until) =>
  p.evaluate(([name, n, until]) => {
    const d = window.__dbg, f = until ? new Function('s', `return ${until}`) : null;
    d.bot(name);
    for (let i = 0; i < n; i++) { d.step(1); if (f?.(d.raw())) break; }
    d.bot();
  }, [name, n, until]);

/** No help for beginners any more. */
const strict = (p) => p.evaluate(() => { const d = window.__dbg; d.step(60); d.poke({ first: false, good: 3 }); });

/** Play until the strip introduces `part`, then `n` ticks more. */
const meet = (p, part, n) =>
  p.evaluate(([part, n]) => {
    const d = window.__dbg;
    d.bot('human');
    for (let i = 0; i < 4000 && d.state().hello !== part; i++) d.step(1);
    d.bot();
    d.step(n);
  }, [part, n]);

/** Play until the festival begins its first fever, or until `n` lanterns burn. */
const lamps = (p, n, more) =>
  p.evaluate(([n, more]) => {
    const d = window.__dbg;
    d.bot('human');
    for (let i = 0; i < 4000 && !(n < 3 ? d.raw().lamps >= n : d.raw().fevers); i++) d.step(1);
    d.bot();
    d.step(more);
  }, [n, more]);
/** The finale shot, then `n` ticks. */
const finale = async (p, n) => { await bot(p, 'human', 6000, 's.phase === "finale"'); await step(p, 40); await draw(p, 'finale'); await up(p); await step(p, n); };
/** Let an event of the rules happen now; `f` gets the running state. */
const event = async (p, f, n = 24) => {
  await step(p, 240);
  await p.evaluate((f) => { const s = window.__dbg.raw(), w = window.__dbg; w.data({ cards: {}, good: 0 }); s.ev.push(new Function('s', `return ${f}`)(s)); }, f);
  await step(p, n);
};
const square = 'poly: [[120,300],[260,300],[260,420],[120,420]]';
const CARDS = {
  chestnut: "{ t: 'stuck', x: 180, y: 300 }",
  giant: "(s.giant = { x: 190, y: 330, c: 1, r: 40, hits: 0, born: s.t - 1, last: 0 }, { t: 'event', kind: 'giant', c: 1 })",
  gianthit: "(s.giant = { x: 190, y: 330, c: 2, r: 40, hits: 0, born: s.t - 1, last: 0 }, { t: 'giantHit', x: 190, y: 330 })",
  bell: "{ t: 'event', kind: 'bell', c: 0 }",
  parade: "{ t: 'event', kind: 'parade', newcomer: -1 }",
  newcomer: "{ t: 'event', kind: 'parade', newcomer: 2 }",
  none: `{ t: 'loop', kind: 'none', ${square} }`,
  norope: `{ t: 'loop', kind: 'norope', ${square} }`,
  tickle: `{ t: 'loop', kind: 'tickle', ${square} }`,
  crowd: `{ t: 'loop', kind: 'crowd', poly: [[60,250],[315,250],[315,470],[60,470]] }`,
  tie: `{ t: 'loop', kind: 'tie', ${square} }`,
  nopal: "{ t: 'volley', count: 3, mult: 1, tier: 1, finale: false, joins: 0 }",
};

const taught = { taught: true, good: 5, runs: 1, seen: { rope: true, streak: true, store: true, fever: true } };
const novice = { taught: true };
const NIGHTS = [1, 2, 3].flatMap((n) => [1, 2, 3, 4, 5, 6, 7, 8].map((k) => `n${n}_${k}`));
const known = { ...taught, good: 9, cards: { giant: true, bell: true, parade: true, newcomer: true }, stages: Object.fromEntries(NIGHTS.map((m) => [m, { stars: 0, best: 0, met: true }])) };
const rich = { ...taught, good: 9, runs: 5, best: 62217, stages: { s1: { stars: 3, best: 5 }, s2: { stars: 2, best: 5 } }, dex: { wear: ['mugi', 'megane', 'tai', 'tongari'], got: ['hana', 'mugi', 'tongari', 'megane', 'neko', 'tai', 'hoshi'], fresh: ['tai'], c: { pops: 4500, runs: 5, fever: 4 } }, daily: { day: '2027-01-02', best: 41000, stamps: 3, last: '2027-01-02' } };
const home = async (p, go = true) => { if (go) await p.evaluate(() => window.__dbg.screen('menu')); await step(p, 40); };
/** The game that runs ends like this; then the result has stood for a while. */
const over = async (p, patch) => {
  await step(p, 20);
  await p.evaluate((patch) => { const d = window.__dbg; d.poke({ ...patch, phase: 'over' }); d.raw().ev.push({ t: 'over' }); for (let i = 0; i < 300 && d.state().screen !== 'result'; i++) d.step(1); }, patch);
  for (let i = 0; i < 40 && !(i > 11 && await p.evaluate(() => { const s = window.__dbg.state(); return s.mode !== 'run' || s.shareReady; })); i++) { await step(p, 12); await p.waitForTimeout(40); }
};
/** A festival with the golden friend in it, a moment after it came. */
const golden = (p) => p.evaluate(() => { const d = window.__dbg; for (let s = 1; s < 99; s++) { d.start(s, 0); d.bot('human'); if (d.state().goldAt === null) continue; for (let i = 0; i < 4000 && d.state().golden < 0; i++) d.step(1); d.bot(); d.step(40); return; } });
export const scenes = [
  { label: '01-title', play: false },
  { label: '02-lesson1', stage: 4, setup: async (p) => { await step(p, 110); } },
  { label: '03-lesson1-draw', stage: 4, setup: async (p) => { await step(p, 20); await draw(p, 'shot', 0.75); await step(p, 3); } },
  { label: '04-menu', data: { ...taught, best: 123456 }, setup: async (p) => { await p.evaluate(() => window.__dbg.screen('menu')); await step(p, 40); } },
  { label: '05-start', data: taught, seed: 4, stage: 0, setup: (p) => step(p, 30) },
  { label: '06-preview', data: taught, seed: 4, stage: 0, setup: async (p) => { await step(p, 90); await draw(p, 'best', 0.85); await step(p, 4); } },
  { label: '07-flight', data: taught, seed: 4, stage: 0, setup: async (p) => { await step(p, 90); await draw(p, 'best'); await up(p); await step(p, 26); } },
  { label: '08-tie', data: taught, seed: 6, stage: 0, setup: async (p) => { await strict(p); await draw(p, 'tie'); await up(p); await step(p, 22); } },
  { label: '09-crowd', data: taught, seed: 6, stage: 0, setup: async (p) => { await strict(p); await draw(p, 'crowd', 0.92); await step(p, 6); } },
  { label: '10-giant', data: taught, seed: 9, stage: 0, setup: async (p) => { await bot(p, 'human', 900, 's.giant && s.t - s.giant.born > 0.5 && !s.flyers.length && !s.drawing'); await step(p, 14); } },
  { label: '11-aim-giant', data: taught, seed: 9, stage: 0, setup: async (p) => { await bot(p, 'human', 900, 's.giant && !s.flyers.length && !s.drawing'); await step(p, 120); await draw(p, 'giant', 0.9); await step(p, 3); } },
  { label: '12-giant-near', data: taught, seed: 9, stage: 0, setup: async (p) => { await bot(p, 'human', 900, 's.giant && !s.flyers.length && !s.drawing'); await step(p, 120); await draw(p, 'giant'); await up(p); await p.evaluate(() => { const d = window.__dbg; for (let i = 0; i < 120; i++) { d.step(1); const s = d.raw(); if (!s.giant || s.flyers.some((f) => f.c === s.giant.c && Math.hypot(f.x - s.giant.x, f.y - s.giant.y) < 85)) break; } }); } },
  { label: '13-giant-go', data: taught, seed: 9, stage: 0, setup: async (p) => { await bot(p, 'human', 900, 's.giant && !s.flyers.length && !s.drawing'); await step(p, 120); await draw(p, 'giant'); await up(p); await p.evaluate(() => { const d = window.__dbg; for (let i = 0; i < 160 && d.raw().giant; i++) d.step(1); d.step(9); }); } },
  { label: '14-fever', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'planner', 3600, 's.fever > 0'); await step(p, 30); } },
  { label: '15-finale-call', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 6000, 's.phase === "finale"'); await step(p, 95); } },
  { label: '16-finale-draw', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 6000, 's.phase === "finale"'); await step(p, 40); await draw(p, 'finale', 0.9); await step(p, 3); } },
  { label: '17-finale-burst', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 6000, 's.phase === "finale"'); await step(p, 40); await draw(p, 'finale'); await up(p); await step(p, 24); } },
  { label: '18-finale-end', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 6000, 's.phase === "finale"'); await step(p, 40); await draw(p, 'finale'); await up(p); await step(p, 60); } },
  { label: '19-result', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 7000, 's.phase === "over"'); await step(p, 110); } },
  { label: '20-stage2', data: taught, seed: 3, stage: 2, setup: async (p) => { await step(p, 200); await draw(p, 'shot', 0.7); await step(p, 3); } },
  { label: '21-stage3', data: taught, seed: 3, stage: 3, setup: (p) => step(p, 330) },
  { label: '22-stage-win', data: taught, seed: 3, stage: 1, setup: async (p) => { await bot(p, 'planner', 7000, 's.phase === "over"'); await step(p, 110); } },
  { label: '23-stage-lost', data: taught, seed: 3, stage: 2, setup: async (p) => { await bot(p, 'random', 7000, 's.phase === "over"'); await step(p, 110); } },
  { label: '24-paused', data: taught, seed: 11, stage: 0, setup: async (p) => { await step(p, 200); await p.evaluate(() => window.__dbg.freeze(false)); await p.locator('.gs-hud .gs-btn').nth(1).tap(); } },
  { label: '25-meet-streak', data: novice, seed: 5, stage: 0, setup: (p) => meet(p, 'streak', 50) },
  { label: '26-meet-lantern', data: novice, seed: 5, stage: 0, setup: (p) => meet(p, 'store', 24) },
  { label: '27-meet-ropes', data: novice, seed: 5, stage: 0, setup: (p) => meet(p, 'rope', 45) },
  { label: '28-help-again', data: taught, seed: 6, stage: 0, setup: async (p) => { await strict(p); for (let i = 0; i < 2; i++) { await draw(p, 'tie'); await up(p); await step(p, 60); } await step(p, 130); } },
  { label: '30-lesson-tap', stage: 4, setup: async (p) => { await step(p, 20); await p.evaluate(() => { const d = window.__dbg; d.act({ type: 'down', x: 190, y: 300 }); d.act({ type: 'up' }); }); await step(p, 50); } },
  { label: '31-lesson-fail', stage: 4, setup: async (p) => { await step(p, 20); await p.evaluate(() => { const d = window.__dbg, m = d.raw().walkers.filter((w) => w.c === 1); const xs = m.map((w) => w.x), ys = m.map((w) => w.y), x0 = Math.min(...xs), y0 = Math.min(...ys); d.act({ type: 'down', x: x0 - 20, y: y0 - 20 }); for (const [x, y] of [[x0 + 20, y0 - 20], [x0 + 20, y0 + 20], [x0 - 20, y0 + 20], [x0 - 20, y0 - 18]]) d.act({ type: 'move', x, y }); d.act({ type: 'up' }); }); await step(p, 30); } },
  { label: '32-lamp1', data: novice, seed: 5, stage: 0, setup: (p) => lamps(p, 1, 20) },
  { label: '33-lamp2', data: novice, seed: 5, stage: 0, setup: (p) => lamps(p, 2, 20) },
  { label: '34-first-fever', data: novice, seed: 5, stage: 0, setup: (p) => lamps(p, 3, 30) },
  { label: '35-fever-on', data: taught, seed: 5, stage: 0, setup: (p) => lamps(p, 3, 130) },
  { label: '36-finale-early', data: taught, seed: 5, stage: 0, setup: (p) => finale(p, 30) },
  { label: '37-finale-counted', data: taught, seed: 5, stage: 0, setup: (p) => finale(p, 112) },
  { label: '38-fields-first-hint', data: novice, seed: 8, stage: 0, setup: (p) => step(p, 190) },
  ...Object.entries(CARDS).map(([name, f], i) => ({ label: `${40 + i}-card-${name}`, data: taught, seed: 5, stage: 0, setup: (p) => event(p, f) })),
  { label: '60-plate', data: taught, seed: 5, stage: 0, setup: async (p) => { await event(p, CARDS.tie, 200); await p.evaluate((f) => { const s = window.__dbg.raw(); s.ev.push(new Function('s', `return ${f}`)(s)); }, CARDS.crowd); await step(p, 14); } },
  ...NIGHTS.map((m, i) => ({ label: `n-${m}`, data: known, seed: m === 'n3_4' ? 70 : 12 + i, stage: 5 + i, setup: async (p) => { await step(p, 116); await aim(p, 'goal'); await step(p, 5); } })),
  { label: 'q-intro', data: taught, seed: 5, stage: 5, setup: (p) => step(p, 60) },
  ...['n1_1', 'n1_6', 'n1_8', 'n2_1', 'n2_2', 'n2_8', 'n3_1', 'n3_8'].map((m) => ({ label: `q-card-${m}`, data: taught, seed: 5, stage: 5 + NIGHTS.indexOf(m), setup: (p) => step(p, 150) })),
  { label: 'q-help', data: { ...taught, stages: { n1_1: { stars: 0, best: 0, met: true, lost: 2 } } }, seed: 5, stage: 5, setup: (p) => step(p, 140) },
  { label: 'q-paid', data: taught, seed: 5, stage: 0, setup: async (p) => { await strict(p); await draw(p, 'best'); await up(p); await p.evaluate(() => { const d = window.__dbg; for (let i = 0; i < 200 && !d.state().paying; i++) d.step(1); d.step(12); }); } },
  { label: 'q-practice3', stage: 4, setup: async (p) => {
    // two lessons done with a square around the first friends, then the third: the hit and its ×N stand clear of the card
    await p.evaluate(() => {
      const g = window.__dbg;
      for (const [i, n] of [4, 3, 3].entries()) {
        for (let k = 0; k < 900 && !(g.raw().lesson === i && !(g.raw().tutWait > 0) && !g.raw().flyers.length); k++) g.step(1);
        g.step(20);
        const m = g.raw().walkers.slice(0, n), xs = m.map((w) => w.x), ys = m.map((w) => w.y), x0 = Math.min(...xs) - 24, x1 = Math.max(...xs) + 24, y0 = Math.min(...ys) - 24, y1 = Math.max(...ys) + 24;
        g.act({ type: 'down', x: x1, y: y1 });
        for (const [x, y] of [[x0, y1], [x0, y0], [x1, y0], [x1, y1]]) { g.act({ type: 'move', x, y }); g.step(4); }
        g.act({ type: 'up' });
      }
      g.step(18);
    });
  } },
  { label: 'q-lamps3', data: taught, seed: 5, stage: 0, setup: async (p) => { await step(p, 30); await p.evaluate(() => window.__dbg.poke({ fevers: 0, lamps: 2, streak: 1, finaleMult: 227 })); await step(p, 40); } },
  { label: 'q-lamps4', data: taught, seed: 5, stage: 0, setup: async (p) => { await step(p, 30); await p.evaluate(() => window.__dbg.poke({ fevers: 1, lamps: 3, streak: 2, finaleMult: 227 })); await step(p, 40); } },
  { label: 'q-lamps8', data: taught, seed: 5, stage: 0, setup: async (p) => { await step(p, 30); await p.evaluate(() => window.__dbg.poke({ fevers: 2, lamps: 5, streak: 2, finaleMult: 227 })); await step(p, 40); } },
  { label: 'q-lamps12', data: taught, seed: 5, stage: 0, setup: async (p) => { await step(p, 30); await p.evaluate(() => window.__dbg.poke({ fevers: 3, lamps: 2, streak: 3, finaleMult: 227 })); await step(p, 40); } },
  { label: 'q-lost', data: { ...known, stages: { n1_6: { stars: 0, best: 0, lost: 6, met: true } } }, seed: 5, stage: 10, setup: async (p) => { await step(p, 60); await p.evaluate(() => window.__dbg.poke({ loopsLeft: 0 })); await step(p, 400); } },
  { label: 'q-won', data: known, seed: 5, stage: 12, setup: async (p) => { await bot(p, 'planner', 7000, 's.phase === "over"'); await step(p, 120); } },
  ...[[12, 'daruma'], [20, 'ghost'], [28, 'thunder']].map(([stage, name]) => ({ label: `q-bow-${name}`, data: known, seed: 5, stage, setup: async (p) => { await step(p, 30); await finale(p, 30); await bot(p, 'human', 2000, 's.finaleShot'); await step(p, 170); } })),
  { label: 'q-map-new', data: taught, setup: async (p) => { await p.evaluate(() => window.__dbg.screen('map')); await step(p, 40); } },
  ...[[9, 'mid'], [17, 'night2'], [25, 'night3']].map(([n, name]) => ({ label: `q-map-${name}`, data: { ...taught, stages: Object.fromEntries(['s1', 's2', 's3', ...NIGHTS].slice(0, n).map((m, i) => [m, { stars: 1 + (i % 3), best: 900 }])) }, setup: async (p) => { await p.evaluate(() => window.__dbg.screen('map')); await step(p, 40); } })),
  { label: '29-lantern-late', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 6000, 's.t > 58 && !s.flyers.length'); await step(p, 20); } },
  // what brings a player back
  { label: 'r-home-new', data: novice, setup: (p) => home(p) },
  { label: 'r-home', data: rich, setup: (p) => home(p) },
  { label: 'r-home-open', data: rich, setup: async (p) => { await p.evaluate(() => { const d = window.__dbg; d.start(3, 0); d.step(400); d.freeze(false); }); await p.waitForTimeout(100); await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(100); await p.reload(); await p.waitForFunction(() => window.__dbg); await p.evaluate(() => window.__dbg.freeze(true)); await p.locator('.gs-start-gate').tap({ position: { x: 60, y: 120 } }); await home(p, false); } },
  { label: 'r-book', data: rich, setup: async (p) => { await p.evaluate(() => window.__dbg.screen('dex')); await step(p, 60); } },
  { label: 'r-book-locked', data: rich, setup: async (p) => { await p.evaluate(() => window.__dbg.screen('dex')); await step(p, 10); await p.locator('[data-id=kinoko]').tap(); await step(p, 50); } },
  { label: 'r-first-present', data: novice, seed: 5, stage: 0, setup: (p) => over(p, { score: 17421, pops: 439, joins: 31, fevers: 1, win: true }) },
  { label: 'r-next-present', data: rich, seed: 5, stage: 0, setup: (p) => over(p, { score: 41250, pops: 400, joins: 44, fevers: 2, win: true }) },
  { label: 'r-stage-present', data: { ...rich, dex: { ...rich.dex, c: { ...rich.dex.c, pops: 5300 } } }, seed: 5, stage: 6, setup: (p) => over(p, { score: 9000, pops: 200, win: true }) },
  ...['2027-01-08', '2027-01-09', '2027-01-10'].map((day, i) => ({ label: `r-day${i + 1}`, day, data: rich, setup: async (p) => { await p.evaluate(() => window.__dbg.daily()); await step(p, i === 0 ? 45 : 200); } })),
  { label: 'r-day-result', day: '2027-01-08', data: rich, setup: async (p) => { await p.evaluate(() => window.__dbg.daily()); await over(p, { score: 62217, pops: 512, joins: 49, fevers: 2, win: true }); } },
  { label: 'r-show', day: '2027-01-08', data: rich, setup: async (p) => { await p.evaluate(() => { for (const k of ['share', 'canShare']) Object.defineProperty(navigator, k, { configurable: true, value: undefined }); window.__dbg.daily(); }); await over(p, { score: 62217, pops: 512, joins: 49, fevers: 2, win: true }); await p.waitForFunction(() => window.__dbg.state().shareReady); await p.locator('.gy-btn', { hasText: 'みせる' }).tap(); await p.waitForTimeout(600); } },
  { label: 'r-snow-title', day: '2026-12-24', data: rich, play: false },
  { label: 'r-snow-home', day: '2026-12-24', data: rich, setup: (p) => home(p) },
  { label: 'r-snow-game', day: '2026-12-24', data: rich, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 900, 's.flyers.length > 1 && s.t > 8'); await step(p, 8); } },
  // the level: on the lantern, on a stage; the spark of a small loop in a まつり
  { label: 's-level', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'slow', 4000, 's.fevers === 1 && s.fever <= 0 && s.t > 30'); await step(p, 20); } },
  { label: 's-spark', data: taught, seed: 7, stage: 0, setup: async (p) => { await p.evaluate(() => window.__dbg.poke({ first: false, good: 9, fevers: 1, level: 2, fever: 60, feverLen: 60 })); await bot(p, 'h_near', 4000, 's.flyers.some((f) => f.landed && f.spark > 3)'); await step(p, 12); } },
  { label: 's-worth', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'slow', 5000, 's.fevers === 2'); await step(p, 40); } },
  { label: 's-stage-level', data: taught, seed: 5, stage: 6, setup: async (p) => { await bot(p, 'human', 5000, 's.level > 1'); await step(p, 12); } },
  { label: 'r-golden', data: rich, setup: async (p) => { await golden(p); } },
];
