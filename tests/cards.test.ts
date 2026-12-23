/** A card counts as told only when it could be read; between two cards there is a rest. */
import { beforeEach, describe, expect, it } from 'vitest';
import { Cards } from '../src/game/cards';
import { Shouts, type Shout } from '../src/game/shouts';
import type { CardKey, Told } from '../src/game/words';
import { makeBot } from '../src/sim/players';
import { act, createGame, step, T, type Command, type Ev, type State } from '../src/sim/rules';

const word = (str: string, prio: number, life: number): Shout => ({ str, prio, life, size: 30, style: 'gold' });
const card = (str: string, prio = 2, life = 1.9): Shout => ({ ...word(str, prio, life), pic: () => undefined });

describe('cards', () => {
  let told: Told, shouts: Shouts, cards: Cards;
  const run = (seconds: number): void => { for (let i = 0; i < Math.round(seconds * 60); i++) { shouts.update(1 / 60); cards.update(1 / 60); } };
  const ask = (k: CardKey): void => cards.explain(k, () => card(k), word(`${k} plate`, 2, 0.7));
  beforeEach(() => { told = {}; shouts = new Shouts(); cards = new Cards(shouts, () => told, (k) => { told[k] = true; }); });

  it('asked while a higher word is up: not told, and it comes the next time', () => {
    shouts.say(word('higher', 3, 1.5));
    ask('chestnut');
    run(3);
    expect(told).toEqual({});
    ask('chestnut');
    expect(shouts.now?.str).toBe('chestnut');
    run(1.1);
    expect(told).toEqual({ chestnut: true });
  });
  it('replaced after half a second: not told', () => {
    ask('tie');
    run(0.5);
    shouts.say(word('higher', 4, 1));
    run(3);
    expect(told).toEqual({});
  });
  it('cut short by a new stroke: not told; a stroke after it was read changes nothing', () => {
    ask('tie');
    run(0.5);
    shouts.hush();
    run(1);
    expect(shouts.now).toBeNull();
    expect(told).toEqual({});
    run(5);
    ask('tie');
    run(1.05);
    shouts.hush();
    expect(told).toEqual({ tie: true });
  });
  it('shown for a second: told', () => {
    ask('bell');
    run(0.95);
    expect(told).toEqual({});
    run(0.1);
    expect(told).toEqual({ bell: true });
  });
  it('two cards never come within five seconds, after one that was read not within ten', () => {
    ask('tie');
    run(0.5);
    shouts.say(word('higher', 4, 1));
    run(4.8);
    ask('bell');
    expect(shouts.now?.pic).toBeUndefined();
    run(1);
    ask('bell');
    expect(shouts.now?.str).toBe('bell');
    run(8);
    ask('giant');
    expect(shouts.now?.pic).toBeUndefined();
    run(4);
    ask('giant');
    expect(shouts.now?.str).toBe('giant');
  });
});

describe('the very first festival', () => {
  it('holds the giant back until the first まつり is over, and never brings two things at once', () => {
    let held = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s: State = createGame(seed, 'run', { W: 375, H: 549, fresh: true }), bot = makeBot('slow', seed) as { tick(s: State): Command[] };
      const at: number[] = [];
      while (s.phase === 'play') {
        for (const c of bot.tick(s)) act(s, c);
        for (const e of step(s) as Ev[]) if (e.t === 'event') {
          if (e.kind === 'giant' && s.t < T.freshGiant!) { expect(s.fevers).toBeGreaterThan(0); expect(s.fever).toBeLessThanOrEqual(0); held++; }
          at.push(s.t);
        }
      }
      expect(at.length).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThanOrEqual(T.freshGap! - 0.05);
    }
    expect(held).toBeGreaterThan(20);
  });
});
