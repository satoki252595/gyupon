// What tools/shots.mjs photographs. `setup(page, size)` runs after the title was tapped (unless
// `play: false`) with the sim frozen: use __dbg.act() and __dbg.step(n) to get to the moment.
export const scenes = [
  { label: 'title', play: false },
  { label: 'play', seed: 11, setup: (p) => p.evaluate(() => void window.__dbg.step(120)) },
  {
    label: 'chain',
    seed: 12,
    setup: (p) =>
      p.evaluate(() => {
        for (let i = 0; i < 7; i++) {
          const b = window.__dbg.state().balls[i * 5];
          window.__dbg.act({ t: 'tap', x: b.x, y: b.y });
          window.__dbg.step(8);
        }
      }),
  },
  { label: 'paused', seed: 11, setup: (p) => p.locator('.gs-hud .gs-btn').nth(1).tap() },
];
