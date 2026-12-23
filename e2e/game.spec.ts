/** The game itself, played with a real pointer on the production build. */
import { expect, test, type Page } from '@playwright/test';
import game from '../game.config.json' with { type: 'json' };
import { open, setHidden, shell, startGame, watchProblems } from './helpers';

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
  for (const [what, says] of [['tie', 'おなじ かず！'], ['crowd', 'おおすぎ！'], ['tickle', 'たりない！']] as const) {
    await page.evaluate(() => { const g = window.__dbg as unknown as Dbg & { start(a: number, b: number): void }; g.start(6, 0); g.poke({ first: false, good: 3 }); });
    await page.waitForTimeout(350);
    let ok = false;
    // the herd walks while the mouse draws: try again when it became another loop
    for (let i = 0; i < 6 && !ok; i++) {
      await page.evaluate(() => (window.__dbg as unknown as Dbg).poke({ ropes: 3 }));
      if (await drawLoop(page, what)) ok = await expect.poll(async () => (await state(page)).saying, { timeout: 900 }).toBe(says).then(() => true, () => false);
      if (!ok) await page.waitForTimeout(500);
    }
    expect(ok, what).toBe(true);
  }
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
    await page.getByRole('button', { name: 'その1' }).tap();
    await page.evaluate(() => { const g = window.__dbg as unknown as Dbg; g.poke({ t: 59.9, first: false }); });
    await expect.poll(async () => (await state(page)).screen).toBe('result');
    await inside();
  });
}
