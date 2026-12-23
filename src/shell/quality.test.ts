import { describe, expect, it } from 'vitest';
import { QualityGovernor } from './quality';

/** Plays runs of `seconds`; a menu follows each, where the wished resolution comes in force. */
function play(cost: (dpr: number) => number, seconds: number, runs = 1): { asked: number[]; used: number[]; q: QualityGovernor } {
  const asked: number[] = [], used: number[] = [];
  let dpr = 2;
  const q = new QualityGovernor({ onAsk: (d) => asked.push(d) });
  for (let r = 0; r < runs; r++) {
    for (let t = 0; t < seconds * 1000; ) {
      const ms = cost(dpr);
      q.frame(ms);
      t += ms;
    }
    used.push((dpr = q.reset()));
  }
  return { asked, used, q };
}

describe('QualityGovernor', () => {
  it('leaves a healthy phone alone, also with a long frame in between', () => {
    const jitter = [17, 16, 17, 17, 16, 17, 19];
    let i = 0;
    const { asked, q } = play(() => (++i === 700 ? 150 : jitter[i % 7]!), 60);
    expect(asked).toEqual([]);
    expect(q.level).toBe(0);
    expect(q.slow).toBe(false);
  });

  it('asks for 1.5 after two bad windows in a row, and not again', () => {
    const { asked, q } = play(() => 30, 10);
    expect(asked).toEqual([1.5]);
    expect(q.slow).toBe(true);
  });

  it('one short slump, or a hitch between two bad windows, is not enough', () => {
    let t = 0;
    expect(play(() => ((t += 17), t % 12_000 < 600 ? 30 : 16.7), 60).asked).toEqual([]);
    let i = 0;
    expect(play(() => (++i % 90 === 0 ? 120 : 30), 30).asked).toEqual([]);
  });

  it('changes nothing during play: the step is in force after the next menu', () => {
    const q = new QualityGovernor();
    for (let t = 0; t < 10_000; t += 30) q.frame(30);
    expect([q.level, q.wanted]).toEqual([0, 1]);
    expect(q.reset()).toBe(1.5);
    expect(q.level).toBe(1);
  });

  it('keeps the lower step when it helps', () => {
    expect(play((d) => (d > 1.5 ? 28 : 16.7), 20, 4).used).toEqual([1.5, 1.5, 1.5, 1.5]);
  });

  it('gives the full resolution back for good when pixels were not the problem', () => {
    const { used, q } = play(() => 33.3, 20, 4); // low-power mode: 30 fps whatever we do
    expect(used).toEqual([1.5, 2, 2, 2]);
    expect(q.gaveUp).toBe(true);
  });
});
