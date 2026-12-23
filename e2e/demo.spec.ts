/** Smoke test of the demo scene. Replace it together with src/demo/. */
import { expect, test } from '@playwright/test';
import { open, shell, startGame, watchProblems } from './helpers';

interface State {
  pops: number;
  chain: number;
  heat: number;
  h: number;
  balls: { x: number; y: number }[];
  particles: number;
  trail: number;
  held: boolean;
  batch: { calls: number; sprites: number };
}

test('taps pop, a drag leaves a trail in slow motion, heat brings the fever layer', async ({ page }) => {
  const problems = watchProblems(page);
  await open(page);
  await startGame(page);
  const state = () => page.evaluate(() => window.__dbg!.state() as State);
  const vp = page.viewportSize()!;

  // a real tap on a real ball, with the world standing still
  await page.evaluate(() => window.__dbg!.pause());
  const s = await state();
  expect(s.balls).toHaveLength(60);
  const b = s.balls.find((q) => q.x > 40 && q.x < 320 && q.y > 100 && q.y < s.h - 40)!;
  await page.touchscreen.tap((b.x * vp.width) / 360, (b.y * vp.width) / 360);
  await page.evaluate(() => window.__dbg!.step(1));
  expect((await state()).pops).toBe(1);
  await page.evaluate(() => window.__dbg!.resume());

  // a drag
  await page.mouse.move(vp.width * 0.3, vp.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(vp.width * 0.7, vp.height * 0.6, { steps: 8 });
  const held = await state();
  expect(held.held).toBe(true);
  expect(held.trail).toBeGreaterThan(5);
  await expect.poll(async () => (await shell(page)).timeScale).toBeLessThan(0.5);
  await page.mouse.up();
  await expect.poll(async () => (await shell(page)).timeScale).toBe(1);

  // a chain, then the fever layer
  await page.evaluate(() => {
    for (let i = 0; i < 8; i++) {
      const q = (window.__dbg!.state() as State).balls[i * 7]!;
      window.__dbg!.act({ t: 'tap', x: q.x, y: q.y });
      window.__dbg!.step(6);
    }
  });
  const hot = await state();
  expect(hot.chain).toBeGreaterThanOrEqual(8);
  expect(hot.particles).toBeGreaterThan(200);
  expect(hot.particles).toBeLessThanOrEqual(300);
  expect(hot.batch.sprites).toBeGreaterThan(300);
  expect(hot.batch.calls).toBeLessThan(10);
  await expect.poll(() => page.evaluate(() => (window.__dbg!.audio() as { mix: number }).mix), { timeout: 10_000 }).toBeGreaterThan(0.95);
  expect(problems()).toEqual([]);
});
