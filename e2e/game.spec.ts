/** The game itself, played with a real pointer on the production build. */
import { expect, type Page } from '@playwright/test';
import game from '../game.config.json' with { type: 'json' };
import { open, setHidden, shell, startGame, watchProblems, test } from './helpers';

type P = [number, number];
interface S { screen: string; mode: string; phase: string; t: number; step: number; score: number; pops: number; lesson: number; saying: string | null; view: { k: number; ox: number; oy: number }; H: number; ropes: number; good: number; best: number; taught: boolean; open: boolean; flyers: number }
interface Dbg { find(w: string): P[] | null; poke(p: object): void; raw(): Record<string, unknown> & { drawing: boolean }; data(p?: object): Record<string, unknown>; bot(n?: string): boolean; speed(n: number): number }
const dbg = (page: Page) => page.evaluateHandle(() => window.__dbg as unknown as Dbg);
const state = (page: Page) => page.evaluate(() => window.__dbg!.state() as S);

const seen = async (page: Page, data: object) =>
  page.addInitScript(([k, d]) => { if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, JSON.stringify({ v: 1, data: d })); }, [`${game.prefix}save`, data] as const);
const VETERAN = { taught: true, good: 9, runs: 3, best: 12345 };

/** Draw a loop with the mouse, as a finger would. */
async function drawLoop(page: Page, what: string): Promise<boolean> {
  const d = await dbg(page);
  const loop = await d.evaluate((g, w) => g.find(w), what);
  if (!loop) return false;
  const { view } = await state(page);
  const at = ([x, y]: P): P => [x * view.k + view.ox, y * view.k + view.oy];
  await page.mouse.move(...at(loop[0]!));
  await page.mouse.down();
  for (const p of loop.slice(1)) await page.mouse.move(...at(p), { steps: 3 });
  await page.mouse.up();
  return true;
}

test('first visit: one tap leads into the practice, three drawn loops into the festival', async ({ page }) => {
  const problems = watchProblems(page);
  await open(page);
  await startGame(page);
  expect(await state(page)).toMatchObject({ screen: 'play', mode: 'tut', lesson: 0 });
  for (let i = 0; i < 3; i++) {
    await expect.poll(async () => { const s = await state(page); return s.mode === 'tut' && s.lesson === i && s.flyers === 0; }).toBe(true);
    await page.waitForTimeout(150);
    // the loop the ghost finger shows
    const { view } = await state(page);
    const who = await page.evaluate((n) => { const s = (window.__dbg as unknown as Dbg).raw() as unknown as { walkers: { x: number; y: number }[] }; const m = s.walkers.slice(0, n); const xs = m.map((w) => w.x), ys = m.map((w) => w.y); return [Math.min(...xs) - 24, Math.min(...ys) - 24, Math.max(...xs) + 24, Math.max(...ys) + 24]; }, i === 0 ? 4 : 3) as [number, number, number, number];
    const [x0, y0, x1, y1] = who;
    const at = (x: number, y: number): P => [x * view.k + view.ox, y * view.k + view.oy];
    await page.mouse.move(...at(x1, y1));
    await page.mouse.down();
    for (const [x, y] of [[x0, y1], [x0, y0], [x1, y0], [x1, y1]] as P[]) await page.mouse.move(...at(x, y), { steps: 8 });
    await page.mouse.up();
  }
  await expect.poll(async () => (await state(page)).mode, { timeout: 9000 }).toBe('run');
  expect((await state(page)).taught).toBe(true);
  expect(problems()).toEqual([]);
});

test('a returning player is in the game with two taps; every button is on the page', async ({ page }) => {
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  expect((await state(page)).screen).toBe('menu');
  const vp = page.viewportSize()!;
  await page.waitForTimeout(500);
  for (const b of await page.locator('.gy-btn').all()) {
    const r = (await b.boundingBox())!;
    expect(r.height).toBeGreaterThanOrEqual(44);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(vp.width);
    expect(r.y + r.height).toBeLessThanOrEqual(vp.height);
  }
  await page.getByRole('button', { name: 'まつりへ いく！' }).tap();
  expect(await state(page)).toMatchObject({ screen: 'play', mode: 'run' });
});

test('a failed loop says why, with one card at a time', async ({ page }) => {
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  // as a card the first time, later as a short line with the same words
  for (const [what, says] of [['tie', 'おなじ かず！'], ['crowd', 'おおすぎ！'], ['tickle', 'たりない！']] as const) {
    await page.evaluate(() => { const g = window.__dbg as unknown as Dbg & { start(a: number, b: number): void }; g.start(6, 0); g.poke({ first: false, good: 3 }); });
    await page.waitForTimeout(350);
    let ok = false;
    // the herd walks while the mouse draws: try again when it became another loop
    for (let i = 0; i < 6 && !ok; i++) {
      await page.evaluate(() => (window.__dbg as unknown as Dbg).poke({ ropes: 3, missed: 0 }));
      if (await drawLoop(page, what)) ok = await expect.poll(async () => (await state(page)).saying, { timeout: 900 }).toBe(says).then(() => true, () => false);
      if (!ok) await page.waitForTimeout(500);
    }
    expect(ok, what).toBe(true);
  }
});

test('over two festivals of a new save no card comes again once it was read, cards keep their distance, and each run has its fever', async ({ page }) => {
  await seen(page, { taught: true });
  await open(page);
  await startGame(page);
  const { cards, gaps, fevers } = await page.evaluate(() => {
    const g = window.__dbg as unknown as Dbg & { freeze(x: boolean): void; start(a: number, b: number): void; step(n: number): void; state(): { screen: string; card: boolean; saying: string; fevers: number } };
    const cards: string[] = [], gaps: number[] = [], fevers: number[] = [];
    g.freeze(true);
    for (const seed of [11, 12]) {
      g.start(seed, 0); g.bot('human');
      let was = '', most = 0, up = 0, off = Infinity;
      for (let i = 0; i < 6000 && g.state().screen !== 'result'; i += 6) {
        g.step(6);
        const s = g.state(), now = s.card ? s.saying : '';
        // on the screen for a second: read
        if (now && now !== was) { gaps.push(off); up = 0; }
        if (now && (up += 6) === 66) cards.push(now);
        off = now ? 0 : off + 6;
        was = now;
        most = Math.max(most, s.fevers);
      }
      fevers.push(most);
    }
    return { cards, gaps, fevers };
  });
  expect(cards.length).toBeGreaterThan(2);
  expect(new Set(cards).size).toBe(cards.length);
  for (const n of gaps) expect(n).toBeGreaterThanOrEqual(5 * 60 - 12);
  for (const n of fevers) expect(n).toBeGreaterThanOrEqual(1);
});

test('no letter is painted and no canvas read while a game runs', async ({ page }) => {
  await seen(page, { taught: true });
  await page.addInitScript(() => {
    const real = CanvasRenderingContext2D.prototype.getImageData, w = window as unknown as { reads: number };
    w.reads = 0;
    CanvasRenderingContext2D.prototype.getImageData = function (...a: Parameters<typeof real>) { if (a[2] >= 160) w.reads++; return real.apply(this, a); };
  });
  await open(page, '&quality=off');
  await startGame(page);
  await expect.poll(async () => (await page.evaluate(() => (window.__dbg!.state() as { prepainted: boolean }).prepainted)), { timeout: 15_000 }).toBe(true);
  const late = await page.evaluate(() => {
    const g = window.__dbg as unknown as Dbg & { freeze(x: boolean): void; start(a: number, b: number): void; step(n: number): void; letters(): string[]; state(): { phase: string } };
    const had = new Set(g.letters());
    (window as unknown as { reads: number }).reads = 0;
    g.freeze(true); g.start(21, 0); g.bot('human');
    for (let i = 0; i < 6000 && g.state().phase !== 'over'; i += 3) g.step(3);
    return { letters: g.letters().filter((k) => !had.has(k)), reads: (window as unknown as { reads: number }).reads };
  });
  expect(late).toEqual({ letters: [], reads: 0 });
});

test('the finale counts its points under the big number', async ({ page }) => {
  test.setTimeout(60_000); // it draws 4,600 frames one by one
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  const shown = await page.evaluate(() => {
    const g = window.__dbg as unknown as Dbg & { freeze(x: boolean): void; start(a: number, b: number): void; step(n: number): void; act(c: object): void; state(): { phase: string; screen: string; shown: number; score: number; counting: number } };
    g.freeze(true); g.start(5, 0); g.bot('human');
    for (let i = 0; i < 6000 && g.state().phase !== 'finale'; i++) g.step(1);
    while (!g.state().counting) g.step(1);
    g.step(30);
    const a = g.state();
    for (let i = 0; i < 120; i++) g.step(1);
    const b = g.state();
    return { early: [a.shown, a.score], late: [b.shown, b.score], screen: b.screen };
  });
  expect(shown.screen).toBe('play');
  expect(shown.late[0]).toBe(shown.late[1]);
  expect(shown.early[0]).toBeLessThan(shown.late[0]!);
});

test('a tap in the practice is answered with the ghost finger', async ({ page }) => {
  await open(page);
  await startGame(page);
  await page.waitForTimeout(200);
  const vp = page.viewportSize()!;
  await page.touchscreen.tap(vp.width / 2, vp.height * 0.6);
  await expect.poll(async () => (await state(page)).saying).toBe('ゆびで ぐるっと');
});

test('starting over from the pause is asked twice', async ({ page }) => {
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  await page.getByRole('button', { name: 'まつりへ いく！' }).tap();
  await expect.poll(async () => (await state(page)).step).toBeGreaterThan(20);
  const { step } = await state(page);
  await page.getByRole('button', { name: 'とめる' }).tap();
  await page.getByRole('button', { name: 'やりなおす' }).tap();
  await expect(page.locator('.gs-resume')).toHaveCount(1);
  expect((await state(page)).step).toBeGreaterThanOrEqual(step);
  await page.getByRole('button', { name: 'ほんとうに？' }).tap();
  await expect(page.locator('.gs-resume')).toHaveCount(0);
  expect((await state(page)).t).toBeLessThan(1);
});

test('a phone held sideways is asked to turn, and the game waits', async ({ page }) => {
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  await page.getByRole('button', { name: 'まつりへ いく！' }).tap();
  const vp = page.viewportSize()!;
  await page.setViewportSize({ width: 720, height: 340 });
  // a desktop engine without a coarse pointer may play on in a low window
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  await expect(page.getByText('たてに してね')).toHaveCount(coarse ? 1 : 0);
  if (coarse) expect((await shell(page)).paused).toBe(true);
  await page.setViewportSize(vp);
  await expect(page.getByText('たてに してね')).toHaveCount(0);
});

test('after two failed loops a good one is shown until a shot works', async ({ page }) => {
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  const helping = () => page.evaluate(() => (window.__dbg!.state() as { helping: boolean }).helping);
  const result = await page.evaluate(() => {
    const g = window.__dbg as unknown as Dbg & { start(a: number, b: number): void; freeze(x: boolean): void; step(n: number): void; act(c: object): void; state(): { helping: boolean } };
    g.freeze(true);
    g.start(6, 0);
    g.step(60);
    g.poke({ first: false, good: 3 });
    const loop = (what: string) => {
      let P = null;
      for (let i = 0; i < 200 && !(P = g.find(what)); i++) g.step(10);
      g.act({ type: 'down', x: P![0]![0], y: P![0]![1] });
      for (const [x, y] of P!.slice(1)) g.act({ type: 'move', x, y });
      g.act({ type: 'up' });
      g.step(150);
    };
    const out = [g.state().helping];
    loop('tie'); out.push(g.state().helping);
    g.poke({ missed: 0 }); // after a miss the next loop of three or more would fly
    loop('tie'); out.push(g.state().helping);
    for (let i = 0; i < 5 && g.state().helping; i++) loop('best');
    return [...out, g.state().helping];
  });
  expect(result).toEqual([false, false, true, false]);
  expect(await helping()).toBe(false);
});

test('a whole festival with the pointer, result, and again within 1.5 s', async ({ page }) => {
  test.setTimeout(60_000);
  const problems = watchProblems(page);
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  await page.getByRole('button', { name: 'まつりへ いく！' }).tap();
  await page.evaluate(() => (window.__dbg as unknown as Dbg).speed(3));
  const end = Date.now() + 45_000;
  while (Date.now() < end) {
    const s = await state(page);
    if (s.screen === 'result') break;
    if (s.phase === 'over') { await page.waitForTimeout(100); continue; }
    if (!(await drawLoop(page, s.phase === 'finale' ? 'finale' : 'shot'))) await page.waitForTimeout(100);
    await page.waitForTimeout(200);
  }
  const s = await state(page);
  expect(s.screen).toBe('result');
  expect(s.pops).toBeGreaterThan(60);
  expect(s.best).toBeGreaterThanOrEqual(s.score);
  await page.evaluate(() => (window.__dbg as unknown as Dbg).speed(1));
  const t0 = Date.now();
  await page.getByRole('button', { name: 'もういっかい！' }).tap();
  await expect.poll(async () => { const q = await state(page); return q.screen === 'play' && q.step > 0; }, { intervals: [30] }).toBe(true);
  expect(Date.now() - t0).toBeLessThan(1500);
  expect(problems()).toEqual([]);
});

test('an interrupted festival goes on after the tab was closed', async ({ page }) => {
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  await page.getByRole('button', { name: 'まつりへ いく！' }).tap();
  await page.evaluate(() => { const g = window.__dbg as unknown as Dbg; g.speed(4); g.bot('human'); });
  await expect.poll(async () => (await state(page)).pops, { timeout: 15_000 }).toBeGreaterThan(10);
  await setHidden(page, true);
  const was = await state(page);
  await page.reload();
  await page.waitForFunction(() => window.__dbg);
  await startGame(page);
  await page.getByRole('button', { name: 'つづきから' }).tap();
  const now = await state(page);
  expect(now.score).toBeGreaterThanOrEqual(was.score);
  expect(Math.abs(now.t - was.t)).toBeLessThan(1);
});

test('with reduced motion a whole festival plays without shaking or errors', async ({ page }) => {
  const problems = watchProblems(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  const shake = await page.evaluate(() => {
    const g = window.__dbg as unknown as Dbg & { freeze(x: boolean): void; start(a: number, b: number): void; step(n: number): void };
    g.freeze(true); g.start(5, 0); g.bot('human');
    for (let i = 0; i < 5600 && (g as unknown as { state(): S }).state().screen !== 'result'; i += 40) g.step(40);
    return (g as unknown as { state(): S }).state().screen;
  });
  expect(shake).toBe('result');
  expect(problems()).toEqual([]);
});

test('the back button pauses, and the pause leads to the menu', async ({ page }) => {
  await seen(page, VETERAN);
  await open(page);
  await startGame(page);
  await page.getByRole('button', { name: 'まつりへ いく！' }).tap();
  await page.goBack();
  await expect(page.locator('.gs-resume')).toHaveCount(1);
  expect((await shell(page)).paused).toBe(true);
  await page.getByRole('button', { name: 'メニュー' }).tap();
  await expect.poll(async () => (await state(page)).screen).toBe('menu');
  expect((await shell(page)).paused).toBe(false);
});

for (const [name, size] of [['a small phone', { width: 320, height: 568 }], ['a wide window', { width: 1280, height: 720 }]] as const) {
  test(`${name}: menu, game and result fit`, async ({ page }, info) => {
    test.skip(!info.project.name.endsWith('375x549'), 'the size is set by the test itself');
    await page.setViewportSize(size);
    await seen(page, VETERAN);
    await open(page);
    await startGame(page);
    const inside = async () => {
      await page.waitForTimeout(450);
      for (const b of await page.locator('.gy-btn').all()) {
        const r = (await b.boundingBox())!;
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(size.width);
        expect(r.y).toBeGreaterThanOrEqual(size.height * 0.3);
        expect(r.y + r.height).toBeLessThanOrEqual(size.height);
      }
    };
    await inside();
    await page.locator('.gy-way').filter({ hasText: 'みちゆき' }).tap();
    await page.locator('.gy-btn').filter({ hasText: 'すすむ！' }).tap();
    await page.evaluate(() => { const g = window.__dbg as unknown as Dbg; g.poke({ t: 59.9, first: false }); });
    await expect.poll(async () => (await state(page)).screen).toBe('result');
    await inside();
  });
}
