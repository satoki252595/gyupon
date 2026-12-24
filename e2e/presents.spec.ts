/** What brings a player back: presents, the book of them, the festival of the day, the picture. */
import { expect, type Page } from '@playwright/test';
import game from '../game.config.json' with { type: 'json' };
import { open, setHidden, startGame, watchProblems, test } from './helpers';

interface S { screen: string; mode: string; phase: string; day: string | null; best: number; runs: number; shareReady: boolean; gift: { x: number; y: number; w: number; h: number } | null; view: { k: number }; dex: { wear: (string | null)[]; got: string[]; fresh: string[]; c: { pops: number } }; daily: { day: string; best: number; stamps: number; last: string }; stages: Record<string, { stars: number }> }
interface Dbg { poke(p: object): void; raw(): { seed: number; cfg: { events: string[]; pieces?: object[]; thorns?: number } }; speed(n: number): number; step(n: number): void; daily(): void; start(seed: number, stage: number): void; screen(n: string): string }
const state = (page: Page) => page.evaluate(() => window.__dbg!.state() as S);
const seen = async (page: Page, data: object, v = 2) =>
  page.addInitScript(([k, d, v]) => { if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, JSON.stringify({ v, data: d })); }, [`${game.prefix}save`, data, v] as const);
const button = (page: Page, name: string | RegExp) => page.locator('.gy-btn').filter({ hasText: name });
const VETERAN = { taught: true, good: 9, runs: 3, best: 12345 };
/** Let the festival that runs end with this. */
const end = async (page: Page, patch: object) => {
  await expect.poll(async () => (await state(page)).screen).toBe('play');
  await page.evaluate((patch) => { const g = window.__dbg as unknown as Dbg; g.step(20); g.poke({ first: false, t: 59.98, ...patch }); g.speed(8); }, patch);
  await expect.poll(async () => (await state(page)).screen, { timeout: 15_000 }).toBe('result');
  await page.evaluate(() => { (window.__dbg as unknown as Dbg).speed(1); });
};

test('a new player finds one button; the first festival brings a present and opens the rest', async ({ page }) => {
  const problems = watchProblems(page);
  await seen(page, { taught: true });
  await open(page, '&day=2027-05-05');
  await startGame(page);
  await expect(page.locator('.gy-btn')).toHaveText(['まつりへ いく！']);
  await button(page, 'まつりへ いく！').tap();
  await end(page, { pops: 40, score: 900 });
  await expect.poll(async () => (await state(page)).gift).not.toBeNull();
  const s = await state(page);
  expect(s.dex.got).toContain('hana');
  expect(s.dex.wear).toContain('hana');
  // the way to play again stands there at once, first and largest
  const wide = (await page.locator('.gy-btn').evaluateAll((l) => l.map((b) => [b.textContent, (b as HTMLElement).offsetWidth] as const)));
  const again = wide.find(([n]) => n === 'もういっかい！')![1];
  for (const [n, w] of wide) expect(w, n!).toBeLessThanOrEqual(again);
  await button(page, 'メニュー').tap();
  for (const n of ['まつりへ いく！', 'きょうの まつり', 'みちゆき', 'ずかん', 'れんしゅう']) await expect(button(page, n)).toHaveCount(1);
  expect(problems()).toEqual([]);
});

test('the card of the present leads to the book; there everything is worn with one tap', async ({ page }) => {
  await seen(page, { ...VETERAN, dex: { wear: [null, null, null, null], got: ['hana', 'mugi'], fresh: [], c: { pops: 1590, runs: 3 } } });
  await open(page, '&day=2027-05-05');
  await startGame(page);
  await button(page, 'まつりへ いく！').tap();
  await end(page, { pops: 60, score: 5000 });
  await page.waitForTimeout(1300);
  const { gift, view, dex } = await state(page);
  expect(dex.wear[0]).toBe('tongari');
  await page.touchscreen.tap(Math.round((gift!.x + gift!.w / 2) * view.k), Math.round((gift!.y + gift!.h / 2) * view.k));
  await expect.poll(async () => (await state(page)).screen).toBe('dex');
  const at = (id: string) => page.locator(`.gy-dex [data-id="${id}"]`);
  await expect(at('tongari')).toHaveAttribute('aria-pressed', 'true');
  await at('friend-2').tap();
  await at('mugi').tap();
  expect((await state(page)).dex.wear).toEqual(['tongari', null, 'mugi', null]);
  await at('mugi').tap();
  expect((await state(page)).dex.wear[2]).toBeNull();
  await at('ichigo').tap(); // not earned: it only says how
  await expect(at('all')).toBeDisabled();
  await expect(at('ichigo')).toHaveAttribute('aria-label', /15,000/);
  await at('hana').tap();
  await at('all').tap();
  expect((await state(page)).dex.wear).toEqual(['hana', 'hana', 'hana', 'hana']);
  await at('back').tap();
  expect((await state(page)).screen).toBe('result');
  await expect(button(page, 'もういっかい！')).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => window.__dbg);
  expect((await state(page)).dex.wear).toEqual(['hana', 'hana', 'hana', 'hana']);
});

test('a save from before the presents keeps everything and gets what it has earned', async ({ page }) => {
  await seen(page, { taught: true, good: 9, runs: 6, best: 62217, cards: { bell: true }, stages: { s1: { stars: 2, best: 5 }, n1_8: { stars: 3, best: 9 } } }, 1);
  await open(page, '&day=2027-05-05');
  await startGame(page);
  const s = await state(page);
  expect(s).toMatchObject({ screen: 'menu', best: 62217, runs: 6, stages: { s1: { stars: 2 }, n1_8: { stars: 3 } } });
  expect(s.dex.got).toEqual(['hana', 'mugi', 'tongari', 'megane']);
  await expect(button(page, 'ずかん')).toHaveClass(/gy-new/);
});

test('the festival of the day has its twist, its own best and a seal; it survives midnight', async ({ page, context }) => {
  await seen(page, VETERAN);
  const day = async (p: Page, d: string) => { await open(p, `&day=${d}`); await startGame(p); };
  await day(page, '2027-01-08');
  await button(page, 'きょうの まつり').tap();
  const first = await page.evaluate(() => { const { seed, cfg } = (window.__dbg as unknown as Dbg).raw(); return { seed, events: cfg.events, pieces: cfg.pieces?.length ?? 0, thorns: cfg.thorns ?? 0 }; });
  expect(first.seed).toBe(20270108);
  await end(page, { score: 99_000, pops: 300 });
  let s = await state(page);
  expect(s.best).toBe(12345); // never the best of all
  expect(s.daily).toMatchObject({ day: '2027-01-08', stamps: 1, last: '2027-01-08' });
  expect(s.daily.best).toBeGreaterThanOrEqual(99_000);
  await button(page, 'もういっかい！').tap();
  await end(page, { score: 10, pops: 3 });
  s = await state(page);
  expect(s.daily.stamps).toBe(1); // one seal a day
  expect(s.daily.best).toBeGreaterThanOrEqual(99_000);
  // begun before midnight, gone on with the next day: it is still the festival of the day it began
  await page.evaluate(() => { const g = window.__dbg as unknown as Dbg & { pause(): void }; g.daily(); g.step(120); });
  await setHidden(page, true);
  const next = await context.newPage();
  await day(next, '2027-01-09');
  await button(next, 'つづきから').tap();
  expect(await next.evaluate(() => { const { seed, cfg } = (window.__dbg as unknown as Dbg).raw(); return { seed, events: cfg.events, pieces: cfg.pieces?.length ?? 0, thorns: cfg.thorns ?? 0 }; })).toEqual(first);
  expect((await state(next)).day).toBe('2027-01-08');
  await end(next, { score: 50, pops: 3 });
  s = await state(next);
  expect(s.daily).toMatchObject({ day: '2027-01-08', stamps: 1 });
  await button(next, 'メニュー').tap();
  await button(next, 'きょうの まつり').tap();
  expect((await state(next)).day).toBe('2027-01-09');
  await end(next, { score: 50, pops: 3 });
  expect((await state(next)).daily).toMatchObject({ day: '2027-01-09', stamps: 2 });
});

test('three days have three twists', async ({ page }) => {
  await seen(page, VETERAN);
  const kinds: string[] = [];
  for (const d of ['2027-01-08', '2027-01-09', '2027-01-10']) {
    await open(page, `&day=${d}`);
    await startGame(page);
    await button(page, 'きょうの まつり').tap();
    kinds.push(await page.evaluate(() => { const { cfg } = (window.__dbg as unknown as Dbg).raw(); return cfg.pieces?.length ? 'gate' : (cfg.thorns ?? 0) > 4 ? 'chestnut' : 'giant'; }));
  }
  expect([...kinds].sort()).toEqual(['chestnut', 'gate', 'giant']);
});

test.describe('the picture to show', () => {
  const result = async (page: Page) => {
    await open(page, '&day=2027-05-05');
    await startGame(page);
    await button(page, 'まつりへ いく！').tap();
    await end(page, { pops: 60, score: 5000 });
    await expect(button(page, 'みせる')).toBeEnabled({ timeout: 10_000 });
  };
  test('is handed to the share sheet inside the tap; closing the sheet is no error', async ({ page }) => {
    const problems = watchProblems(page);
    await seen(page, VETERAN);
    await page.addInitScript(() => {
      const w = window as unknown as { shared: object[] };
      w.shared = [];
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: { files: File[]; url?: string; text?: string }) => {
        const f = d.files[0]!, b = await createImageBitmap(f);
        w.shared.push({ name: f.name, type: f.type, w: b.width, h: b.height, keys: Object.keys(d) });
        throw new DOMException('closed', 'AbortError');
      } });
      // the event is over when something was waited for: look while it runs
      addEventListener('click', () => queueMicrotask(() => { (w as unknown as { inTap: number }).inTap = w.shared.length; }), true);
    });
    await result(page);
    await button(page, 'みせる').tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { shared: object[] }).shared)).toEqual([{ name: 'gyupon.jpg', type: 'image/jpeg', w: 1080, h: 1350, keys: ['files'] }]);
    await page.waitForTimeout(200);
    await expect(page.locator('.gy-shot')).toHaveCount(0);
    await button(page, 'みせる').tap(); // and it can be asked for again
    await expect.poll(() => page.evaluate(() => (window as unknown as { shared: object[] }).shared.length)).toBe(2);
    expect(problems()).toEqual([]);
  });
  test('without a share sheet it stands there to be kept, and closes', async ({ page }) => {
    await seen(page, VETERAN);
    await page.addInitScript(() => { for (const k of ['share', 'canShare']) Object.defineProperty(navigator, k, { configurable: true, value: undefined }); });
    await result(page);
    await button(page, 'みせる').tap();
    await expect(page.getByText('ながおしで ほぞん')).toBeVisible();
    await expect.poll(async () => (await page.locator('.gy-shot img').boundingBox())?.width ?? 0).toBeGreaterThan(200);
    const vp = page.viewportSize()!, img = (await page.locator('.gy-shot img').boundingBox())!;
    expect(img.width / img.height).toBeCloseTo(0.8, 1);
    expect(img.y + img.height).toBeLessThan(vp.height);
    await button(page, 'とじる').tap();
    await expect(page.locator('.gy-shot')).toHaveCount(0);
    expect((await state(page)).screen).toBe('result');
  });
});

/** Every visible button is what a finger meets, on a grid of points over it. */
async function reachable(page: Page, where: string): Promise<void> {
  await page.waitForTimeout(550);
  const { n, bad } = await page.evaluate(() => {
    const bad: string[] = [];
    let n = 0;
    for (const b of document.querySelectorAll<HTMLElement>('button, a[href]')) {
      const r = b.getBoundingClientRect(), css = getComputedStyle(b);
      if (!r.width || css.visibility === 'hidden' || css.display === 'none') continue;
      n++;
      for (let i = 1; i < 6; i++) for (let j = 1; j < 4; j++) {
        const x = r.x + (r.width * i) / 6, y = r.y + (r.height * j) / 4;
        if (y < 0 || y >= innerHeight) continue;
        const e = document.elementFromPoint(x, y);
        if (e !== b && !b.contains(e)) bad.push(`${b.textContent || b.getAttribute('aria-label')} at ${Math.round(x)},${Math.round(y)}: ${e?.tagName}.${e?.className} ${(e as HTMLElement)?.innerText?.slice(0, 20)}`);
      }
    }
    return { n, bad };
  });
  expect(n, where).toBeGreaterThan(0);
  expect(bad, where).toEqual([]);
}
test('nothing lies over a button on any screen', async ({ page }) => {
  test.setTimeout(60_000);
  await seen(page, { ...VETERAN, stages: { s1: { stars: 3, best: 9 }, s2: { stars: 1, best: 9 } } });
  await open(page, '&day=2027-05-05');
  await reachable(page, 'title');
  await startGame(page);
  await reachable(page, 'menu');
  const go = (n: string) => page.evaluate((n) => void (window.__dbg as unknown as Dbg).screen(n), n);
  await go('dex');
  await reachable(page, 'the book');
  await go('map');
  // the map scrolls below its own buttons: they, and the lantern in the middle
  await page.waitForTimeout(500);
  for (const b of [page.locator('.gy-btn').first(), page.locator('[data-stage="s3"]')]) await b.tap({ trial: true, timeout: 3000 });
  await page.evaluate(() => (window.__dbg as unknown as Dbg).start(3, 5));
  await reachable(page, 'a stage and its card');
  await end(page, { loopsLeft: 0 });
  await reachable(page, 'the result of a stage');
  await page.evaluate(() => (window.__dbg as unknown as Dbg).daily());
  await reachable(page, 'the festival of the day');
  await end(page, { score: 5000 });
  await reachable(page, 'its result');
  await button(page, 'メニュー').tap();
  await page.evaluate(() => { const g = window.__dbg as unknown as Dbg; g.start(3, 0); g.step(120); });
  await setHidden(page, true);
  await setHidden(page, false);
  await reachable(page, 'the pause');
});


test('no text breaks inside a word, also when the font is an eighth wider', async ({ page }, info) => {
  test.setTimeout(60_000);
  await seen(page, { ...VETERAN, best: 1_234_567, daily: { day: '2027-05-05', best: 1_234_567, stamps: 128, last: '2027-05-05' } });
  await open(page, '&day=2027-05-05');
  /** Lines of every text on the page, and the texts that stick out of their button or the page. */
  const look = () => page.evaluate(() => {
    const lines: Record<string, number> = {}, out: string[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = n.textContent!.trim(), el = n.parentElement!;
      if (!text || el.closest('script,style,[hidden]') || !el.checkVisibility?.()) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const all = [...r.getClientRects()].filter((q) => q.width > 1);
      if (!all.length || (all[0]!.height < 3)) continue;
      lines[text] = new Set(all.map((q) => Math.round(q.top))).size;
      const box = (el.closest('button') ?? document.documentElement).getBoundingClientRect();
      if (all.some((q) => q.left < box.left + 3 || q.right > box.right - 3)) out.push(text);
    }
    return { lines, out };
  });
  const wide = await page.addStyleTag({ content: 'html.wide *{letter-spacing:.125em!important}' });
  expect(wide).toBeTruthy();
  const check = async (name: string) => {
    await page.waitForTimeout(400);
    for (const size of [{ width: 320, height: 568 }, { width: 375, height: 549 }, page.viewportSize()!]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(250);
      const a = await look();
      await page.evaluate(() => document.documentElement.classList.add('wide'));
      const b = await look();
      await page.evaluate(() => document.documentElement.classList.remove('wide'));
      expect(b.lines, `${name} ${size.width}`).toEqual(a.lines);
      expect(b.out, `${name} ${size.width}`).toEqual([]);
      for (const [text, n] of Object.entries(a.lines)) if (name !== 'title') expect(n, `${name} ${size.width}: ${text}`).toBe(1);
    }
    await page.setViewportSize(info.project.use.viewport!);
  };
  await check('title');
  await startGame(page);
  await check('menu');
  for (const day of ['2027-05-06', '2027-05-07']) { // the other two festivals, with their line instead of the best score
    await page.goto(`./?dbg=1&day=${day}`);
    await page.waitForFunction(() => window.__dbg);
    await page.addStyleTag({ content: 'html.wide *{letter-spacing:.125em!important}' });
    await startGame(page);
    await check(day);
  }
  await button(page, /みちゆき/).tap();
  await check('map');
  await button(page, 'メニュー').tap();
  await button(page, /ずかん/).tap();
  await check('dex');
  await page.locator('.gy-dex [data-id="back"]').tap();
  await button(page, 'まつりへ いく！').tap();
  await end(page, { pops: 60, score: 1_234_567 });
  await check('result');
});
