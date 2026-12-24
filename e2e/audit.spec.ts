/** What an audit of the game found, so that it does not come back: music, labels, double taps, hidden buttons, the slow line. */
import { expect, type Page } from '@playwright/test';
import game from '../game.config.json' with { type: 'json' };
import { ITEMS } from '../src/game/dex';
import { open, startGame, test } from './helpers';

interface S { screen: string; mode: string; open: boolean; gift: { x: number; y: number; w: number; h: number } | null; view: { k: number; oy: number } }
interface Dbg { poke(p: object): void; speed(n: number): number; step(n: number): void; daily(): void; start(seed: number, stage: number): void; screen(n: string): string; data(p?: object): { effects: boolean; music: boolean; open: unknown } }
const state = (page: Page) => page.evaluate(() => window.__dbg!.state() as S);
const data = (page: Page) => page.evaluate(() => (window.__dbg as unknown as Dbg).data());
const seen = async (page: Page, d: object) =>
  page.addInitScript(([k, d]) => { if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, JSON.stringify({ v: 2, data: d })); }, [`${game.prefix}save`, d] as const);
const button = (page: Page, name: string | RegExp) => page.locator('.gy-btn').filter({ hasText: name });
const go = (page: Page, n: string) => page.evaluate((n) => void (window.__dbg as unknown as Dbg).screen(n), n);
const start = (page: Page, seed: number, stage: number) => page.evaluate(([a, b]) => (window.__dbg as unknown as Dbg).start(a!, b!), [seed, stage]);
const VETERAN = { taught: true, good: 9, runs: 3, best: 12345 };
/** The game that runs is over now; true as soon as the result stands there. */
const end = async (page: Page, patch: object) => {
  await page.evaluate((patch) => { const g = window.__dbg as unknown as Dbg & { raw(): { ev: object[] } }; g.step(20); g.poke({ first: false, ...patch, phase: 'over' }); g.raw().ev.push({ t: 'over' }); }, patch);
  await page.waitForFunction(() => (window.__dbg!.state() as S).screen === 'result', null, { polling: 'raf' });
};

test.describe('music goes on after the result', () => {
  for (const way of ['button', 'card'] as const) for (const wait of [300, 1500, 3000]) test(`${way}, ${wait} ms after the result`, async ({ page }) => {
    await seen(page, { ...VETERAN, dex: { wear: [null, null, null, null], got: ['hana', 'mugi'], fresh: [], c: { pops: 1590, runs: 3 } } });
    await open(page, '&day=2027-05-05');
    await startGame(page);
    const music = () => page.evaluate(() => { const { state, track, playing } = window.__dbg!.audio() as { state: string; track: string | null; playing: boolean }; return { state, playing: playing && track }; });
    await expect.poll(async () => (await music()).playing, { timeout: 15_000 }).toBe('title'); // the file is there
    await button(page, 'まつりへ いく！').tap();
    await expect.poll(async () => (await music()).playing, { timeout: 15_000 }).toBe('festival');
    await end(page, { pops: 60, score: 5000 });
    await page.waitForTimeout(wait);
    if (way === 'button') { const b = (await button(page, 'きせかえ').boundingBox())!; await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } else {
      // the card listens as soon as it has opened
      await expect.poll(async () => {
        const { screen, gift, view } = await state(page);
        if (screen === 'result' && gift) await page.touchscreen.tap((gift.x + gift.w / 2) * view.k, (gift.y + gift.h / 2) * view.k);
        return (await state(page)).screen;
      }, { intervals: [50] }).toBe('dex');
    }
    if (way === 'button' && (await state(page)).screen === 'result') await button(page, 'きせかえ').tap(); // too early for a new screen
    await expect.poll(async () => (await state(page)).screen).toBe('dex');
    await page.waitForTimeout(4000);
    expect(await music()).toEqual({ state: 'running', playing: 'title' });
    await page.locator('.gy-dex [data-id=back]').tap();
    await expect.poll(async () => (await state(page)).screen).toBe('result');
    await page.waitForTimeout(4000);
    expect(await music()).toEqual({ state: 'running', playing: 'title' });
  });
});

test('no label breaks or sticks out, with a full save and a wider font', async ({ page }, info) => {
  test.skip(info.project.name.includes('402x714') || info.project.name.includes('440x796'), 'goes through the four sizes itself');
  test.setTimeout(120_000);
  const IDS = ['n1', 'n2', 'n3'].flatMap((n) => Array.from({ length: 8 }, (_, i) => `${n}_${i + 1}`));
  const stages = Object.fromEntries(['s1', 's2', 's3', ...IDS].map((k) => [k, { stars: 3, best: 1_234_567, met: true }]));
  const sizes = [[320, 568], [375, 549], [402, 714], [440, 796]] as const;
  const look = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.gy-btn')].map((b) => {
    const lines: number[] = [], walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) { const r = document.createRange(); r.selectNodeContents(n); lines.push(new Set([...r.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top))).size); }
    const r = b.getBoundingClientRect();
    return { name: b.textContent!, lines, fits: b.scrollWidth <= b.clientWidth && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight };
  }));
  const check = async (where: string) => {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(450);
      const plain = await look();
      await page.evaluate(() => document.documentElement.classList.add('wide'));
      const wide = await look();
      await page.evaluate(() => document.documentElement.classList.remove('wide'));
      expect(plain.length, where).toBeGreaterThan(0);
      for (const [i, b] of wide.entries()) {
        expect(b.lines, `${where} ${width}: ${b.name}`).toEqual(plain[i]!.lines);
        expect(Math.max(...b.lines), `${where} ${width}: ${b.name}`).toBe(1);
        expect(plain[i]!.fits && b.fits, `${where} ${width}: ${b.name}`).toBe(true);
      }
    }
  };
  for (const day of ['2026-12-24', '2026-12-25', '2026-12-26']) {
    await page.goto(`./?dbg=1&day=${day}`);
    await page.waitForFunction(() => window.__dbg);
    await page.addStyleTag({ content: '.wide *{letter-spacing:.08em!important}' });
    await page.evaluate(([day, stages]) => {
      (window.__dbg as unknown as Dbg).data({ taught: true, good: 9, runs: 9, best: 1_234_567, stages, daily: { day, best: 1_234_567, stamps: 100, last: day } });
    }, [day, stages] as const);
    await startGame(page);
    await page.evaluate((all) => { (window.__dbg as unknown as { data(): { dex: { got: string[] } } }).data().dex.got = all; }, ITEMS.map((i) => i.id));
    await go(page, 'menu');
    await expect(button(page, 'ずかん')).toContainText('16/16');
    await expect(button(page, 'みちゆき')).toContainText('★81');
    await check(`menu ${day}`);
  }
  await start(page, 3, 5);
  await end(page, { win: true, loopsLeft: 3 });
  await expect(button(page, 'つぎへ')).toBeVisible();
  await check('stage clear');
  await page.evaluate(() => { const g = window.__dbg as unknown as Dbg; g.data({ stages: { ...(g.data() as unknown as { stages: object }).stages, n1_2: { stars: 0, best: 0, lost: 9 } } }); });
  await start(page, 3, 6);
  await end(page, { win: false, loopsLeft: 0 });
  await expect(button(page, 'つぎへ すすむ')).toBeVisible();
  await check('stage passed');
  await start(page, 3, 0);
  await end(page, { score: 1_234_567 });
  await check('festival result');
});

test.describe('a double tap presses nothing on the next screen', () => {
  /** Twice on the same spot; with the time between the two. */
  const twice = async (page: Page, name: string | RegExp, gap: number) => {
    await expect(button(page, name)).toBeEnabled();
    const b = (await button(page, name).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
    // both from inside the page: a slow machine must not stretch the time between them
    await page.evaluate(([x, y, gap]) => new Promise<void>((done) => {
      const tap = () => (document.elementFromPoint(x!, y!) as HTMLElement).click();
      tap();
      setTimeout(() => { tap(); done(); }, gap!);
    }), [x, y, gap]);
    await page.waitForTimeout(100);
  };
  for (const gap of [120, 300]) test(`${gap} ms`, async ({ page }) => {
    await seen(page, { ...VETERAN, stages: Object.fromEntries(['s1', 's2', 's3'].map((k) => [k, { stars: 2, best: 9 }])) });
    await open(page, '&day=2027-05-05');
    await startGame(page);
    await twice(page, 'みちゆき', gap);
    expect((await state(page)).screen).toBe('map');
    await twice(page, 'メニュー', gap);
    expect(await state(page)).toMatchObject({ screen: 'menu' });
    await button(page, 'まつりへ いく！').tap();
    await end(page, { score: 5000 });
    await twice(page, 'メニュー', gap);
    expect((await state(page)).screen).toBe('menu');
    expect((await data(page)).effects).toBe(true);
    // one tap a little later is one tap; a switch can be pressed again at once
    await go(page, 'map');
    await page.waitForTimeout(400);
    await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.gy-btn')].find((b) => b.textContent === 'メニュー')!.click());
    expect((await state(page)).screen).toBe('menu');
    await page.waitForTimeout(400);
    for (const on of [false, true]) {
      await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.gy-btn')].find((b) => b.textContent!.startsWith('おと '))!.click());
      expect((await data(page)).effects).toBe(on);
    }
  });
});

test('on the map no lantern can be tapped under the title', async ({ page }) => {
  await seen(page, { ...VETERAN, stages: Object.fromEntries(['s1', 's2', 's3'].map((k) => [k, { stars: 2, best: 9 }])) });
  await open(page, '&day=2027-05-05');
  await startGame(page);
  await go(page, 'map');
  const { bad, n, at } = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('.gy-path')!, { view } = window.__dbg!.state() as S, bad: string[] = [];
    // the lantern it opened at, on the screen
    const r = document.querySelector('[data-stage=n1_1]')!.getBoundingClientRect(), at = (r.top + r.height / 2) / innerHeight;
    let n = 0;
    for (let y0 = 0; y0 <= el.scrollHeight - el.clientHeight; y0 += 45) {
      el.scrollTop = y0; n++;
      for (let y = 2; y < 74 * view.k + view.oy; y += 6) for (let x = 5; x < innerWidth; x += 24) { const e = document.elementFromPoint(x, y); if (e?.closest('[data-stage]')) bad.push(`${y0}: ${x},${y}`); }
    }
    return { bad, n, at };
  });
  expect(n).toBeGreaterThan(20);
  expect(bad).toEqual([]);
  expect(at).toBeGreaterThan(0.4);
  expect(at).toBeLessThan(0.62);
});

test('on the title every row of the start button starts the game', async ({ page }) => {
  await open(page);
  for (const size of [{ width: 320, height: 568 }, page.viewportSize()!]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const b = document.querySelector('.gs-start-gate .gs-label')!, q = b.getBoundingClientRect(), a = document.querySelector('.gs-start-gate .gs-link')!, bad: number[] = [];
      for (let y = Math.ceil(q.top); y < q.bottom; y++) if (document.elementFromPoint(q.left + q.width / 2, y) !== b) bad.push(y);
      return { bad, link: a.getBoundingClientRect().height };
    });
    expect(r.bad, `${size.width}`).toEqual([]);
    expect(r.link).toBeGreaterThanOrEqual(44);
  }
});

test.describe('a slow line', () => {
  test.use({ serviceWorkers: 'block' }); // its fetches cannot be held back here
  test('on a slow line the first taps sound before the music has arrived', async ({ page }) => {
    let release = () => undefined as void;
    const held = new Promise<void>((f) => { release = f; });
    await page.route(/audio\/title/, async (r) => { await held; await r.continue().catch(() => undefined); });
    await open(page);
    const files = () => page.evaluate(() => (window.__dbg!.audio() as { loaded: string[] }).loaded);
    await expect.poll(files).toEqual(expect.arrayContaining(['sfx:tap', 'sfx:pop', 'sfx:launch', 'sfx:launchbig']));
    expect((await files()).some((f) => f.startsWith('title'))).toBe(false);
    release();
    await expect.poll(async () => (await files()).some((f) => f.startsWith('title')), { timeout: 15_000 }).toBe(true);
  });
});

test.describe('the card of a giant or a bell never lies on it', () => {
  for (const [from, to] of [[1, 5], [6, 10]] as const) test(`first festivals ${from} to ${to}`, async ({ page }) => {
    test.setTimeout(120_000);
    await seen(page, { taught: true });
    await open(page, '&quality=off');
    await startGame(page);
    let cards = 0, frames = 0;
    for (let seed = from; seed <= to; seed++) {
      const r = await page.evaluate((seed) => {
        interface Guest { y: number; r: number }
        const g = window.__dbg as unknown as Dbg & { freeze(on: boolean): void; bot(n: string): void; raw(): { phase: string; giant: Guest | null; bell: Guest | null }; state(): { screen: string; saying: string | null; sayAt: [number, number] | null } };
        g.data({ runs: 0, cards: {}, cuts: {}, good: 0, seen: {} } as object);
        g.freeze(true); g.start(seed, 0); g.bot('slow');
        const bad: string[] = [];
        let was = '', cards = 0, frames = 0;
        for (let i = 0; i < 4000; i++) {
          g.step(was ? 1 : 6); // every frame while one is up
          const s = g.raw();
          if (s.phase !== 'play') break;
          const { saying, sayAt } = g.state(), on = saying?.startsWith('おおもの') ? s.giant : saying?.startsWith('すずが') ? s.bell : null;
          if (on && saying !== was) cards++;
          was = on ? saying! : '';
          if (!on || !sayAt) continue;
          frames++;
          if (on.y + on.r > sayAt[0] && on.y - on.r < sayAt[1]) bad.push(`seed ${seed} step ${i}: ${saying} ${sayAt} on ${on.y}`);
        }
        return { bad: bad.slice(0, 5), cards, frames };
      }, seed);
      expect(r.bad).toEqual([]);
      cards += r.cards; frames += r.frames;
    }
    expect(cards).toBeGreaterThan(8);
    expect(frames).toBeGreaterThan(300);
  });
});
