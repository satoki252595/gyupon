// What stalls a game: letters painted and pixels read back after it began, and frames over 33 ms.
//   npm run build && node tools/hitch.mjs [-- --engine=webkit|chromium --size=375x549 --runs=2 --speed=1]
// A new save plays `runs` festivals, so the first one shows every card for the first time. At
// --speed above 1 only the letters and the reads mean something, not the frames.
// Exit 1 when a letter was painted or a 160 px canvas was read during a game.
import { GAME, launch, openPhone, option, serve, SIZES, startGame } from './browser.mjs';

const engine = option('engine', 'webkit'), speed = Number(option('speed', 1)), runs = Number(option('runs', 2));
const { url, stop } = await serve();
const browser = await launch(engine);
let bad = 0;
try {
  for (const base of SIZES.filter((s) => !option('size') || s.name === option('size'))) {
    const ctx = await openPhone(browser, base, { serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => { bad++; console.log(e.message); });
    await page.addInitScript(([k, data]) => {
      localStorage.setItem(k, JSON.stringify({ v: 1, data }));
      const real = CanvasRenderingContext2D.prototype.getImageData;
      window.__reads = 0;
      CanvasRenderingContext2D.prototype.getImageData = function (...a) { if (a[2] >= 160) window.__reads++; return real.apply(this, a); };
      window.__long = []; window.__cards = [];
      let last = 0, was = null;
      const f = (t) => {
        const s = window.__dbg?.state();
        if (last && t - last > 33 && s?.screen === 'play') window.__long.push({ ms: Math.round(t - last), t: +s.t.toFixed(1), saying: s.saying, fever: s.fever > 0 });
        if (s?.card && s.saying !== was) window.__cards.push(s.saying);
        was = s?.card ? s.saying : null;
        last = t;
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, [`${GAME.prefix}save`, { taught: true }]);
    await page.goto(`${url}?dbg=1`);
    await page.waitForFunction(() => window.__dbg);
    const t0 = Date.now();
    await startGame(page);
    await page.waitForFunction(() => window.__dbg.state().prepainted, null, { timeout: 60_000 });
    console.log(`${engine} ${base.name}: ready ${Date.now() - t0} ms after the tap, ${await page.evaluate(() => `${window.__dbg.letters().length} letters ${Math.round(window.__dbg.state().letterBytes / 1e6)} MB, all sprites ${Math.round(window.__dbg.state().paintBytes / 1e6)} MB`)}`);
    for (let r = 0; r < runs; r++) {
      await page.evaluate(([seed, speed]) => {
        const d = window.__dbg;
        window.__before = new Set(d.letters()); window.__reads = 0; window.__long = []; window.__cards = [];
        d.start(seed, 0); d.speed(speed); d.bot('human');
      }, [11 + r, speed]);
      await page.waitForFunction(() => window.__dbg.state().screen === 'result' || window.__dbg.state().phase === 'over', null, { timeout: 200_000 });
      const q = await page.evaluate(() => ({ late: window.__dbg.letters().filter((k) => !window.__before.has(k)), reads: window.__reads, long: window.__long, cards: window.__cards, score: window.__dbg.state().score, level: window.__dbg.shell().qualityLevel }));
      bad += q.late.length + q.reads;
      console.log(`  run ${r + 1}: score ${q.score}, cards ${JSON.stringify(q.cards)}, letters painted late ${q.late.length}, big reads ${q.reads}, quality step ${q.level}`);
      if (q.late.length) console.log(`    ${q.late.join(' ')}`);
      if (speed === 1) console.log(`    frames over 33 ms: ${q.long.length ? JSON.stringify(q.long) : 'none'}`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  stop();
}
process.exitCode = bad ? 1 : 0;
