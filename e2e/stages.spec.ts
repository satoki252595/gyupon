/** The way through the stages: what opens, what is kept, and the map itself. */
import { expect, type Page } from '@playwright/test';
import game from '../game.config.json' with { type: 'json' };
import { open, startGame, watchProblems, test } from './helpers';

interface S { screen: string; mode: string; phase: string; stageRopes: number; loopsLeft: number; core: string; stages: Record<string, { stars: number; best: number; lost?: number }> }
interface Dbg { poke(p: object): void; raw(): { cfg: { time?: number }; prog: Record<string, number> }; speed(n: number): number }
const state = (page: Page) => page.evaluate(() => window.__dbg!.state() as S);
const seen = async (page: Page, data: object) =>
  page.addInitScript(([k, d]) => { if (!localStorage.getItem(k as string)) localStorage.setItem(k as string, JSON.stringify({ v: 1, data: d })); }, [`${game.prefix}save`, data] as const);
const OLD = { taught: true, good: 9, runs: 3, best: 12345 };
const button = (page: Page, name: string | RegExp) => page.locator('.gy-btn').filter({ hasText: name });

const toMap = async (page: Page) => {
  await button(page, 'みちゆき').tap();
  await expect.poll(async () => (await state(page)).screen).toBe('map');
};
/** End the stage that runs, won or lost. */
const end = async (page: Page, win: boolean) => {
  await expect.poll(async () => (await state(page)).screen).toBe('play');
  await page.evaluate((win) => {
    const g = window.__dbg as unknown as Dbg, s = g.raw();
    g.speed(8);
    if (win) g.poke({ pops: 999, combos: 99, bells: 99, giants: 99, banks: 99, prog: Object.fromEntries(Object.keys(s.prog).map((k) => [k, 99])) });
    else g.poke({ loopsLeft: 0, t: (s.cfg.time ?? 60) - 0.02 });
  }, win);
  await expect.poll(async () => (await state(page)).screen, { timeout: 15_000 }).toBe('result');
};

test('who loses the first stage six times gets more ropes, and then the way to その2', async ({ page }) => {
  test.setTimeout(90_000);
  const problems = watchProblems(page);
  await seen(page, OLD);
  await open(page);
  await startGame(page);
  await toMap(page);
  await expect(page.locator('[data-stage="s2"]')).toBeDisabled();
  await button(page, 'すすむ！').tap();
  const given: number[] = [];
  for (let i = 0; i < 6; i++) {
    await expect.poll(async () => (await state(page)).screen).toBe('play');
    given.push((await state(page)).stageRopes);
    await expect(button(page, 'つぎへ')).toHaveCount(0);
    await end(page, false);
    if (i < 5) await button(page, 'もういっかい！').tap();
  }
  expect(given).toEqual([0, 0, 4, 4, 8, 8]);
  await button(page, 'つぎへ すすむ').tap();
  await expect.poll(async () => (await state(page)).mode).toBe('s2');
  expect((await state(page)).stages.s1!.stars).toBe(0);
  expect(problems()).toEqual([]);
});

test('who wins every stage gets from その1 to the last night', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('375x549'), 'the way is the same on every size');
  test.setTimeout(180_000);
  const problems = watchProblems(page);
  await seen(page, OLD);
  await open(page);
  await startGame(page);
  await toMap(page);
  await button(page, 'すすむ！').tap();
  const modes: string[] = [];
  for (let i = 0; i < 27; i++) {
    await expect.poll(async () => { const s = await state(page); return s.screen === 'play' && !modes.includes(s.mode); }).toBe(true);
    modes.push((await state(page)).mode);
    await end(page, true);
    if (i < 26) await button(page, 'つぎへ').tap();
  }
  expect(modes[0]).toBe('s1');
  expect(modes.at(-1)).toBe('n3_8');
  expect(Object.values((await state(page)).stages).filter((r) => r.stars > 0)).toHaveLength(27);
  await expect(button(page, 'つぎへ')).toHaveCount(0);
  await page.screenshot({ path: `.scratch/last-${info.project.name}.png` });
  expect(problems()).toEqual([]);
});

test('a save from before the nights keeps its stars and goes on where it was', async ({ page }) => {
  await seen(page, { ...OLD, stages: { s1: { stars: 3, best: 4000 }, s2: { stars: 2, best: 3000 }, s3: { stars: 1, best: 2000 } } });
  await open(page);
  await startGame(page);
  await expect(button(page, 'みちゆき')).toContainText('★6');
  await toMap(page);
  await expect(page.locator('[data-stage="s1"]')).toHaveAttribute('aria-label', /ほし 3/);
  await expect(page.locator('[data-stage="n1_1"]')).toBeEnabled();
  await expect(page.locator('[data-stage="n1_2"]')).toBeDisabled();
  await button(page, 'すすむ！').tap();
  await expect.poll(async () => (await state(page)).mode).toBe('n1_1');
});

test('the map scrolls, a lantern starts its stage, and back is the menu', async ({ page }) => {
  await seen(page, { ...OLD, stages: Object.fromEntries(['s1', 's2', 's3', 'n1_1', 'n1_2', 'n1_3', 'n1_4', 'n1_5', 'n1_6', 'n1_7', 'n1_8'].map((m) => [m, { stars: 2, best: 1 }])) });
  await open(page);
  await startGame(page);
  await toMap(page);
  const top = () => page.locator('.gy-path').evaluate((e) => e.scrollTop);
  const was = await top();
  await page.locator('.gy-path').evaluate((e) => { e.scrollTop += 700; });
  expect(await top()).toBeGreaterThan(was + 300);
  await button(page, 'メニュー').tap();
  await expect.poll(async () => (await state(page)).screen).toBe('menu');
  await toMap(page);
  await page.locator('[data-stage="n1_8"]').tap();
  await expect.poll(async () => (await state(page)).mode).toBe('n1_8');
});
