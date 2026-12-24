// The first seconds of night stages on a page that has never shown their pieces: every frame over
// `limit` ms, and what was painted or said in it. A bot plays at the real speed.
//   npm run build && node tools/firsts.mjs [--stages=n1_1,n1_2 --engine=webkit --size=375x549 --secs=11 --warm=2500 --bot=human|none --limit=33]
// Three calls with different stages may run at the same time; more of them measure each other.
// Exit 1 when a frame took longer than `limit` ms.
import { GAME, launch, openPhone, option, serve, SIZES, startGame } from './browser.mjs';
import { NIGHT_STAGES } from '../tests/design/stages.mjs';

const all = Object.keys(NIGHT_STAGES), stages = option('stages', all.join(',')).split(',');
const limit = Number(option('limit', 33)), secs = Number(option('secs', 11)), size = SIZES.find((s) => s.name === option('size', '375x549'));
const { url, stop } = await serve();
const browser = await launch(option('engine', 'webkit'));
let bad = 0, frames = 0;
try {
  for (const m of stages) {
    const ctx = await openPhone(browser, size, { serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => { bad++; console.log(`${m}: ${e.message}`); });
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ v: 1, data: { taught: true, good: 9, runs: 3, best: 1000 } })), `${GAME.prefix}save`);
    await page.goto(`${url}?dbg=1`);
    await page.waitForFunction(() => window.__dbg);
    await page.waitForTimeout(Number(option('warm', 2500)));
    await startGame(page);
    await page.evaluate(([i, bot]) => {
      const d = window.__dbg;
      window.__log = [];
      let last = performance.now(), n = d.letters().length;
      const f = (t) => { const s = d.state(), k = d.letters().length; window.__log.push({ ms: t - last, t: s.t ?? 0, saying: s.saying, letters: k - n }); n = k; last = t; requestAnimationFrame(f); };
      requestAnimationFrame(f);
      d.start(21 + i, 5 + i);
      if (bot !== 'none') d.bot(bot);
    }, [all.indexOf(m), option('bot', 'human')]);
    await page.waitForTimeout(secs * 1000);
    const log = await page.evaluate(() => window.__log), long = log.filter((x) => x.ms > limit);
    frames += log.length;
    bad += long.length;
    console.log(`${m}: ${log.length} frames, longest ${Math.round(Math.max(...log.map((x) => x.ms)))} ms${long.map((x) => `; ${Math.round(x.ms)} ms at t ${x.t.toFixed(1)} 「${x.saying ?? ''}」 letters +${x.letters}`).join('')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  stop();
}
console.log(`${frames} frames, ${bad} over ${limit} ms`);
process.exitCode = bad ? 1 : 0;
