/**
 * Smoke test of the shell on the production build (WebKit and Chromium; 375x549, 402x714,
 * 440x796): the things earlier games got wrong on phones. It knows nothing about the game, so it
 * stays valid whatever is played; e2e/game.spec.ts is the part that goes with the game. The game
 * draws with Canvas 2D: there is no WebGL context to lose, emptied canvases are tested instead.
 */
import { expect } from '@playwright/test';
import game from '../game.config.json' with { type: 'json' };
import { canvasRect, open, setHidden, shell, START, startGame, watchProblems, test } from './helpers';

const RESUME = 'タップで さいかい';
const audio = (page: Parameters<typeof shell>[0]) => page.evaluate(() => window.__dbg!.audio() as { state: string });

test('without ?dbg=1 the page plays and shows no debug interface', async ({ page }) => {
  const problems = watchProblems(page);
  await page.goto('./');
  await expect(page.getByText(START)).toBeVisible();
  expect(await page.evaluate(() => '__dbg' in window)).toBe(false);
  await page.locator('.gs-start-gate').tap({ position: { x: 60, y: 120 } });
  await expect(page.locator('.gs-start-gate')).toHaveCount(0);
  await page.getByRole('button', { name: 'スキップ' }).tap(); // the first thing worth saving
  await page.waitForTimeout(500);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.length).toBeGreaterThan(0);
  expect(keys.filter((k) => !k.startsWith(game.prefix))).toEqual([]);
  expect(problems()).toEqual([]);
});

test('the title waits for a tap; the tap starts the game, the sound and the music', async ({ page }) => {
  const problems = watchProblems(page);
  await open(page);
  await expect(page.getByText(START)).toBeVisible();
  expect((await audio(page)).state).toBe('none'); // nothing audio before a tap
  const t0 = (await shell(page)).tick;
  await page.waitForTimeout(200);
  expect((await shell(page)).tick).toBe(t0);
  await startGame(page);
  await expect.poll(async () => (await audio(page)).state).toBe('running');
  await expect.poll(async () => (await shell(page)).tick).toBeGreaterThan(t0 + 5);
  await expect.poll(() => page.evaluate(() => (window.__dbg!.audio() as { rmsDb: number }).rmsDb), { timeout: 10_000 }).toBeGreaterThan(-45);
  expect(problems()).toEqual([]);
});

for (const how of ['rejects', 'never answers', 'does not exist'] as const) {
  test(`the game starts although the sound ${how}`, async ({ page }) => {
    await page.addInitScript((kind) => {
      const w = window as unknown as Record<string, unknown>;
      if (kind === 'does not exist') {
        delete w.AudioContext;
        delete w.webkitAudioContext;
        delete w.OfflineAudioContext;
        return;
      }
      Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' });
      AudioContext.prototype.resume = () => (kind === 'rejects' ? Promise.reject(new Error('no')) : new Promise(() => undefined));
    }, how);
    const problems = watchProblems(page);
    await open(page);
    await startGame(page);
    const t0 = (await shell(page)).tick;
    await expect.poll(async () => (await shell(page)).tick).toBeGreaterThan(t0 + 20);
    const vp = page.viewportSize()!;
    for (let i = 0; i < 3; i++) await page.touchscreen.tap(vp.width / 2, vp.height / 2);
    await expect.poll(async () => (await shell(page)).tick).toBeGreaterThan(t0 + 60);
    expect(problems()).toEqual([]);
  });
}

test('sound that fails at first starts on a later tap', async ({ page }) => {
  await page.addInitScript(() => {
    const real = AudioContext.prototype.resume;
    const state = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state')!;
    let taps = 0;
    addEventListener('pointerup', () => taps++, true); // the plaza cancels touchstart, so no click follows there
    Object.defineProperty(AudioContext.prototype, 'state', { get(this: AudioContext) { return taps < 3 ? 'suspended' : (state.get!.call(this) as string); } });
    AudioContext.prototype.resume = function () { return taps < 3 ? Promise.reject(new Error('not yet')) : real.call(this); };
  });
  await open(page);
  await startGame(page);
  expect((await audio(page)).state).not.toBe('running');
  const vp = page.viewportSize()!;
  await expect
    .poll(async () => {
      await page.touchscreen.tap(vp.width / 2, vp.height / 2);
      return (await audio(page)).state;
    }, { intervals: [400] })
    .toBe('running');
});

test('the world fills the page: no bars, no scroll, resolution capped at 2', async ({ page, browserName }) => {
  await open(page);
  await startGame(page);
  const vp = page.viewportSize()!;
  expect(await canvasRect(page)).toEqual({ x: 0, y: 0, w: vp.width, h: vp.height });
  const m = await page.evaluate(() => {
    const c = document.querySelector('#gs-root canvas') as HTMLCanvasElement;
    const de = document.documentElement;
    return { w: c.width, h: c.height, dpr: devicePixelRatio, sx: de.scrollWidth - de.clientWidth, sy: de.scrollHeight - de.clientHeight };
  });
  const dpr = Math.min(2, m.dpr);
  expect([m.w, m.h]).toEqual([Math.round(vp.width * dpr), Math.round(vp.height * dpr)]);
  expect(m.sx).toBeLessThanOrEqual(0);
  expect(m.sy).toBeLessThanOrEqual(0);
  if (browserName === 'chromium') {
    await page.mouse.move(vp.width / 2, vp.height / 2);
    await page.mouse.wheel(0, 600);
  }
  await page.evaluate(() => {
    scrollTo(0, 400);
    if (document.scrollingElement) document.scrollingElement.scrollTop = 400;
  });
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
  const css = await page.evaluate(() => {
    const b = getComputedStyle(document.body);
    return [b.touchAction, b.overscrollBehaviorY, b.userSelect || b.webkitUserSelect];
  });
  expect(css).toEqual(['none', 'none', 'none']);
  const menu = await page.evaluate(() => {
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    document.querySelector('#gs-root canvas')!.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(menu).toBe(true);
});

test('buttons are big enough and on the page', async ({ page }) => {
  await open(page);
  await startGame(page);
  await page.waitForTimeout(500); // they pop in
  const vp = page.viewportSize()!;
  for (const b of await page.locator('.gs-hud .gs-btn:visible, .gy-btn:visible').all()) {
    const r = (await b.boundingBox())!;
    expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44);
    expect(r.x + r.width).toBeLessThanOrEqual(vp.width);
    expect(r.y).toBeGreaterThanOrEqual(0);
  }
});

test('a resize re-lays the page; a wide window gets a centred column', async ({ page }) => {
  await open(page);
  await startGame(page);
  await page.setViewportSize({ width: 390, height: 600 });
  await expect.poll(() => canvasRect(page)).toEqual({ x: 0, y: 0, w: 390, h: 600 });
  await page.setViewportSize({ width: 1024, height: 700 });
  await expect.poll(() => canvasRect(page)).toEqual({ x: 272, y: 0, w: 480, h: 700 });
  const r = (await page.locator('.gs-hud').boundingBox())!;
  expect(r.x + r.width).toBeLessThanOrEqual(752);
  expect(r.x).toBeGreaterThan(272);
});

test('hiding the page pauses; only a tap resumes', async ({ page }) => {
  await open(page);
  await startGame(page);
  await expect.poll(async () => (await audio(page)).state).toBe('running');
  await setHidden(page, true);
  const t0 = (await shell(page)).tick;
  await expect.poll(async () => (await audio(page)).state).toBe('suspended');
  await page.waitForTimeout(250);
  expect(await shell(page)).toMatchObject({ paused: true, tick: t0 });
  await setHidden(page, false);
  await page.waitForTimeout(200);
  expect((await shell(page)).paused).toBe(true);
  await expect(page.getByText(RESUME)).toBeVisible();
  await page.locator('.gs-resume').tap({ position: { x: 60, y: 200 } });
  await expect(page.locator('.gs-resume')).toHaveCount(0);
  await expect.poll(async () => (await audio(page)).state).toBe('running');
  await expect.poll(async () => (await shell(page)).tick).toBeGreaterThan(t0 + 5);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  expect((await shell(page)).paused).toBe(true);
});

test('the pause and sound buttons work, and muting is remembered', async ({ page }) => {
  await open(page);
  await startGame(page);
  await page.getByRole('button', { name: 'とめる' }).tap();
  await expect(page.getByText(RESUME)).toBeVisible();
  await page.getByRole('button', { name: 'おとを けす' }).tap(); // reachable above the overlay
  expect((await shell(page)).paused).toBe(true);
  await page.reload();
  await page.waitForFunction(() => window.__dbg);
  await expect(page.getByRole('button', { name: 'おとを だす' })).toBeVisible();
});

test('a stroke may start at the very edge: the page keeps the touch from the browser', async ({ page }) => {
  await open(page);
  await startGame(page);
  const vp = page.viewportSize()!;
  await page.mouse.move(3, vp.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(vp.width / 2, vp.height * 0.6, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => (window.__dbg!.pointer as () => { drags: number; edgeIgnored: number })())).toMatchObject({ drags: 1, edgeIgnored: 0 });
  // a cancelled touchstart is what stops the back swipe of Safari
  expect(await page.evaluate(() => {
    const e = new Event('touchstart', { bubbles: true, cancelable: true });
    document.querySelector('#gs-root canvas')!.dispatchEvent(e);
    return e.defaultPrevented;
  })).toBe(true);
});

test('painted canvases that WebKit emptied paint themselves again', async ({ page }) => {
  await open(page);
  await startGame(page);
  const n = await page.evaluate(() => window.__dbg!.blank());
  expect(n).toBeGreaterThan(0);
  expect((await shell(page)).lostCanvases).toHaveLength(n);
  await expect.poll(async () => (await shell(page)).lostCanvases, { timeout: 12_000 }).toEqual([]);
  expect((await shell(page)).heals).toBeGreaterThanOrEqual(n);
});

test('canvases are looked after without a stall: one pixel read in a frame at most', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const w = window as unknown as { reads: number[]; soon: string[] }, real = CanvasRenderingContext2D.prototype.getImageData;
    w.reads = [0]; w.soon = [];
    let letters = 0, at = -1e9; // when the last letters were painted
    CanvasRenderingContext2D.prototype.getImageData = function (...a: Parameters<typeof real>) {
      w.reads[w.reads.length - 1]!++;
      if (performance.now() - at < 900) w.soon.push(`${a[2]} px at ${Math.round(performance.now() - at)} ms: ${new Error().stack}`);
      return real.apply(this, a);
    };
    const next = () => {
      w.reads.push(0);
      const n = (window.__dbg?.state() as { letters: number } | undefined)?.letters ?? 0;
      if (n !== letters) { letters = n; at = performance.now(); }
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  });
  await open(page);
  const most = async (ms: number) => {
    await page.evaluate(() => { (window as unknown as { reads: number[] }).reads = [0]; });
    await page.waitForTimeout(ms);
    return page.evaluate(() => { const { reads } = window as unknown as { reads: number[] }; return { most: Math.max(...reads), all: reads.reduce((a, b) => a + b, 0) }; });
  };
  await startGame(page); // a new player: the practice
  await page.evaluate(() => { (window as unknown as { soon: string[] }).soon = []; }); // loading measures pictures, and the test itself has looked
  const seen = [await most(7000)];
  for (const [n, ms] of [[5, 7000], [0, 30_000]] as const) {
    await page.evaluate((m) => { window.__dbg!.start(7, m); (window.__dbg as unknown as { bot(n: string): void }).bot('human'); }, n);
    seen.push(await most(ms));
  }
  for (const s of seen) { expect(s.most).toBeLessThanOrEqual(1); expect(s.all).toBeGreaterThan(15); }
  // a read waits for all painting that is still to do: never soon after letters were painted
  expect(await page.evaluate(() => (window as unknown as { soon: string[] }).soon)).toEqual([]);
});

test('back from the background, what was lost is there at once', async ({ page }) => {
  await open(page);
  await startGame(page);
  const left = await page.evaluate(() => {
    window.__dbg!.pause();
    window.__dbg!.blank();
    document.dispatchEvent(new Event('visibilitychange'));
    return (window.__dbg!.shell() as { lostCanvases: string[] }).lostCanvases;
  });
  expect(left).toEqual([]);
});

test('frozen with one seed, two visits give the same picture', async ({ page }) => {
  const shot = async (seed: number) => {
    await open(page, '&quality=off');
    await startGame(page);
    await page.evaluate((s) => {
      window.__dbg!.freeze(true);
      (window.__dbg as unknown as { settle(): void }).settle();
      window.__dbg!.start(s, 1);
      window.__dbg!.step(40);
    }, seed);
    await page.waitForTimeout(100);
    return page.screenshot();
  };
  const a = await shot(5);
  const b = await shot(5);
  const c = await shot(6);
  // share of pixels that differ; Chromium's rasteriser now and then spoils a few pixels of a letter
  const differ = (p: Buffer, q: Buffer) => page.evaluate(async (urls) => {
    const [u, v] = await Promise.all(urls.map(async (url) => {
      const i = new Image();
      i.src = url;
      await i.decode();
      const k = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d', { willReadFrequently: true })!;
      k.drawImage(i, 0, 0);
      return k.getImageData(0, 0, i.width, i.height).data;
    }));
    let n = 0;
    for (let i = 0; i < u!.length; i += 4) if (Math.abs(u![i]! - v![i]!) + Math.abs(u![i + 1]! - v![i + 1]!) + Math.abs(u![i + 2]! - v![i + 2]!) > 6) n++;
    return n / (u!.length / 4);
  }, [p, q].map((x) => 'data:image/png;base64,' + x.toString('base64')));
  if (!a.equals(b)) expect(await differ(a, b)).toBeLessThan(0.0002);
  expect(await differ(a, c)).toBeGreaterThan(0.02);
});

test('the credits page opens and leads back', async ({ page }) => {
  const problems = watchProblems(page);
  await open(page);
  await page.getByText('クレジット').tap();
  await expect(page).toHaveURL(/credits\.html$/);
  await expect(page.getByText('CC0', { exact: false }).first()).toBeVisible();
  await page.getByRole('link', { name: 'もどる' }).first().tap();
  await expect(page.getByText(START)).toBeVisible();
  expect(problems()).toEqual([]);
});
