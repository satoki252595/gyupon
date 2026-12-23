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

const taught = { taught: true, good: 5, runs: 1, seen: { rope: true, streak: true, store: true, fever: true } };
const novice = { taught: true };
export const scenes = [
  { label: '01-title', play: false },
  { label: '02-lesson1', stage: 4, setup: async (p) => { await step(p, 110); } },
  { label: '03-lesson1-draw', stage: 4, setup: async (p) => { await step(p, 20); await draw(p, 'shot', 0.75); await step(p, 3); } },
  { label: '04-menu', data: taught, setup: async (p) => { await p.evaluate(() => window.__dbg.screen('menu')); await step(p, 40); } },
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
  { label: '18-finale-end', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 6000, 's.phase === "finale"'); await step(p, 40); await draw(p, 'finale'); await up(p); await step(p, 85); } },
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
  { label: '29-lantern-late', data: taught, seed: 5, stage: 0, setup: async (p) => { await bot(p, 'human', 6000, 's.t > 58 && !s.flyers.length'); await step(p, 20); } },
];
