// The two moments a first player meets that are not a running festival: the practice from its first
// picture on, and the result screen opening. Prints every frame over 25 ms and what was painted.
//   node tools/moments.mjs [--engine=webkit --size=402x714 --dir=dist --warm=0 --limit=33]
// `warm`: ms the title stands before the tap (a quick starter gives the painter no time).
// Exit 1 when a letter was painted late, or a frame took longer than `limit` ms.
import path from 'node:path';
import { GAME, launch, openPhone, option, serve, SIZES, startGame } from './browser.mjs';

const engine = option('engine', 'webkit'), warm = Number(option('warm', 1500)), limit = Number(option('limit', 33));
const { url, stop } = await serve(path.resolve(option('dir', 'dist')));
const browser = await launch(engine);
let bad = 0;
const watch = () => {
  window.__log = []; window.__mark = new Set();
  let last = 0;
  const f = (t) => {
    const d = window.__dbg, s = d?.state();
    if (s && last) {
      const ks = d.letters(), fresh = ks.length - window.__mark.size;
      const late = fresh > 0 && s.screen !== 'title' ? ks.filter((k) => !window.__mark.has(k)).slice(0, 40) : [];
      if (fresh > 0) window.__mark = new Set(ks);
      window.__log.push({ ms: t - last, scr: s.screen, t: +(s.t ?? 0).toFixed(2), saying: s.saying ?? null, fresh, late });
    }
    last = t;
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};
const report = (name, log) => {
  const long = log.filter((x) => x.ms > 25), max = Math.max(0, ...log.map((x) => x.ms));
  if (max > limit) bad++;
  console.log(`  ${name}: ${log.length} frames, longest ${Math.round(max)} ms, letters painted late ${log.reduce((n, x) => n + Math.max(0, x.fresh), 0)}`);
  const late = log.flatMap((x) => x.late);
  if (name.startsWith('result') && late.length) { bad++; console.log(`    ${late.join(' ')}`); }
  for (const x of long.slice(0, 14)) console.log(`    ${Math.round(x.ms)} ms  ${x.scr} t ${x.t}${x.saying ? ` 「${x.saying}」` : ''}${x.fresh > 0 ? ` letters +${x.fresh}` : ''}`);
};
try {
  for (const base of SIZES.filter((s) => !option('size') || s.name === option('size'))) {
    console.log(`${engine} ${base.name}`);
    const ctx = await openPhone(browser, base, { serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => { bad++; console.log(e.message); });
    await page.addInitScript((k) => localStorage.removeItem(k), `${GAME.prefix}save`);
    await page.goto(`${url}?dbg=1`);
    await page.waitForFunction(() => window.__dbg);
    await page.evaluate(watch);
    await page.waitForTimeout(warm);
    await page.evaluate(() => { window.__log = []; });
    await startGame(page);
    await page.waitForTimeout(8000);
    report('practice, first 8 s', await page.evaluate(() => window.__log.filter((x) => x.scr === 'play')));
    // a whole festival at four times the speed, then the end at the real one
    await page.evaluate(() => { const d = window.__dbg; d.start(11, 0); d.speed(4); d.bot('beginner'); });
    await page.waitForFunction(() => window.__dbg.state().phase !== 'play', null, { timeout: 90_000 });
    await page.evaluate(() => { const d = window.__dbg; d.speed(1); window.__log = []; });
    await page.waitForFunction(() => window.__dbg.state().screen === 'result', null, { timeout: 60_000 });
    await page.waitForTimeout(4000);
    const log = await page.evaluate(() => window.__log);
    const at = log.findIndex((x) => x.scr === 'result');
    report('last bow', log.slice(Math.max(0, at - 120), at));
    report('result, first 4 s', log.slice(at));
    await ctx.close();
  }
} finally {
  await browser.close();
  stop();
}
process.exitCode = bad ? 1 : 0;
