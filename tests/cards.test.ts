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
  let told: Told, cuts: Record<string, number>, shouts: Shouts, cards: Cards;
  const run = (seconds: number): void => { for (let i = 0; i < Math.round(seconds * 60); i++) { shouts.update(1 / 60); cards.update(1 / 60); } };
  const ask = (k: CardKey): void => cards.explain(k, () => card(k), word(`${k} plate`, 2, 0.7));
  const newGame = (): void => { shouts = new Shouts(); cards = new Cards(shouts, () => told, (k) => { told[k] = true; }, (k) => (cuts[k] = (cuts[k] ?? 0) + 1)); };
  beforeEach(() => { told = {}; cuts = {}; newGame(); });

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
  /** Asked for, and pushed away by a stroke; true when it was the card and not the plate. */
  const cut = (k: CardKey): boolean => {
    ask(k);
    const full = !!shouts.now?.pic;
    run(0.4);
    shouts.hush();
    shouts.hush(); // two strokes on one card are one cut
    run(6);
    return full;
  };
  it('cut short by a stroke twice: no third time, only the plate', () => {
    expect(cut('chestnut')).toBe(true);
    expect(told).toEqual({});
    expect(cut('chestnut')).toBe(true);
    expect(told).toEqual({ chestnut: true });
    ask('chestnut');
    expect(shouts.now?.str).toBe('chestnut plate');
    expect(cuts).toEqual({ chestnut: 2 });
  });
  it('the cuts count across games, and for each card alone', () => {
    expect(cut('chestnut')).toBe(true);
    newGame();
    expect(cut('giant')).toBe(true);
    expect(told).toEqual({});
    expect(cut('chestnut')).toBe(true);
    expect(told).toEqual({ chestnut: true });
  });
  it('pushed away by a higher word: not a cut', () => {
    for (let i = 0; i < 3; i++) {
      ask('tie');
      expect(shouts.now?.str).toBe('tie');
      run(0.5);
      shouts.say(word('higher', 4, 1));
      run(7);
    }
    expect(cuts).toEqual({});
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

describe('a card and the guest it speaks of', () => {
  const HALF = 66; // half a card
  const clear = (sh: Shouts, y: number, r: number, what: string): void => {
    const [a, b] = sh.span!;
    expect(b - a, what).toBe(HALF * 2);
    expect(y + r <= a || y - r >= b, `${what}: card ${a} to ${b}`).toBe(true);
    expect(a, what).toBeGreaterThanOrEqual(100);
    expect(b, what).toBeLessThanOrEqual(sh.H);
  };
  it('never overlap, wherever the guest stands and whatever flies about', () => {
    for (const H of [549, 666, 678]) for (const lid of [0, 40]) for (const y of [130, 200, 280, 400, 470]) for (const r of [24, 38]) for (const focus of [[], [y], [150, 300], [500], [120, 260, 380, 520]]) {
      const what = `H ${H} lid ${lid} y ${y} r ${r} focus ${focus}`, sh = new Shouts();
      Object.assign(sh, { H, lid });
      sh.focus = [...focus];
      sh.say({ ...card('guest', 3), keep: [y, r] });
      clear(sh, y, r, what);
      // the same card, but it has to wait for another word first
      const late = new Shouts();
      Object.assign(late, { H, lid });
      late.say(word('higher', 4, 1));
      late.say({ ...card('guest', 3), keep: [y, r] });
      expect(late.now!.str).toBe('higher');
      late.focus = [...focus];
      for (let i = 0; i < 70; i++) late.update(1 / 60);
      expect(late.now!.str).toBe('guest');
      clear(late, y, r, `${what}, waited`);
    }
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
