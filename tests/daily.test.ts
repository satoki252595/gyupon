import { describe, expect, it } from 'vitest';
import { dayKey, dayNumber, daySeed, parseDay, TWISTS, twistOf, type Day } from '../src/sim/daily';

const at = (n: number): Day => { const d = new Date(n * 86_400_000); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
describe('the festival of the day', () => {
  it('counts days like a calendar, over leap years and the end of a century', () => {
    for (let n = 0; n < 60_000; n += 1) if (dayNumber(at(n)) !== n) throw new Error(String(at(n)));
    expect(dayNumber([2026, 12, 24])).toBe(Date.UTC(2026, 11, 24) / 86_400_000);
  });
  it('has another twist every day and comes round after three', () => {
    const n = dayNumber([2026, 12, 30]);
    const ids = Array.from({ length: 6 }, (_, i) => twistOf(at(n + i)).id);
    expect(new Set(ids.slice(0, 3)).size).toBe(TWISTS.length);
    expect(ids.slice(3)).toEqual(ids.slice(0, 3));
  });
  it('names and seeds a day', () => {
    expect(dayKey([2027, 1, 5])).toBe('2027-01-05');
    expect(parseDay('2027-01-05')).toEqual([2027, 1, 5]);
    for (const x of ['', null, 5, '2027-1-5', {}]) expect(parseDay(x)).toBeNull();
    expect(daySeed([2027, 1, 5])).toBe(20270105);
  });
});
