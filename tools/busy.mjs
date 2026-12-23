// The busiest second of the game, for the frame-time probe: fever, a bot that shoots all the time,
// a full herd and about 300 particles in the air. `finale` = everybody flies at once.
export async function busy(page, _size, phase = 'fever') {
  if (phase === 'idle') return page.waitForTimeout(500); // the baseline: what the browser itself does
  await page.evaluate((phase) => {
    const d = window.__dbg;
    const s = d.raw();
    if (!s || s.phase === 'over' || d.state().screen !== 'play' || (phase === 'finale') !== (s.phase === 'finale')) {
      d.start(5, 0);
      if (phase === 'finale') d.poke({ t: 75.9, finaleMult: 95 });
    }
    if (phase === 'fever') d.poke({ fever: 7, ropes: 3, t: 30 });
    d.bot(phase === 'fever' ? 'greedy' : 'planner');
    d.load(Math.max(0, 300 - d.state().sparks));
  }, phase);
  await page.waitForTimeout(500);
}
