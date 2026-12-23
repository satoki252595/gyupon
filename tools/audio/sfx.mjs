// The effects. Each entry: how it is made, how loud it is next to the music (`level`, LU above
// or below -16 LUFS, highest 400 ms), and how the player treats it (voices, priority, shortest
// gap, ducking). Tuned effects are in D, so chains and stings fit the music.
import { biquad, noise, resample, samples } from './engine.mjs';
import { midiToHz, rng, SR } from './lib.mjs';

const TAU = 2 * Math.PI;
const buf = (s) => new Float32Array(Math.round(s * SR));
/** Mix `x` into `y` from `at` seconds on. */
function put(y, x, at = 0, g = 1) {
  const o = Math.round(at * SR);
  for (let i = 0; i < x.length && o + i < y.length; i++) y[o + i] += x[i] * g;
  return y;
}
function fadeOut(y, s = 0.03) {
  const n = Math.min(y.length, Math.round(s * SR));
  for (let i = 0; i < n; i++) y[y.length - 1 - i] *= i / n;
  return y;
}
/** A tone whose pitch and level are functions of time. */
function tone(seconds, hz, amp, shape = Math.sin) {
  const y = buf(seconds);
  let ph = 0;
  for (let i = 0; i < y.length; i++) {
    const t = i / SR;
    ph += (TAU * hz(t)) / SR;
    y[i] = shape(ph) * amp(t);
  }
  return y;
}
function air(seconds, type, hz, q, amp, seed) {
  const y = noise(Math.round(seconds * SR), rng(seed));
  let f = null;
  for (let i = 0; i < y.length; i++) {
    if (i % 64 === 0) {
      const next = biquad(type, hz(i / SR), q);
      // glide: run the new filter from here; 64 samples are short enough to hide the change
      f = f && typeof hz.fixed === 'boolean' ? f : next;
    }
    y[i] = f(y[i]) * amp(i / SR);
  }
  return y;
}
const steady = (v) => Object.assign(() => v, { fixed: true });
function hit(inst, k = 0, semis = 0, seconds = 1) {
  const s = samples(inst)[k];
  return resample(s.x, Math.pow(2, semis / 12), Math.round(seconds * SR));
}
function note(inst, midi, seconds) {
  const set = samples(inst);
  const s = set.reduce((a, b) => (Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a));
  return resample(s.x, Math.pow(2, (midi - s.midi) / 12), Math.round(seconds * SR));
}
const decay = (tau, attack = 0.002) => (t) => Math.min(1, t / attack) * Math.exp(-t / tau);

export const effects = {
  /** Small wooden tick for buttons. */
  tap: {
    level: -7, voices: 3, priority: 2, minGapMs: 40,
    render: () => fadeOut(put(put(buf(0.14), hit('fuchi', 0, 5, 0.14)), tone(0.08, () => midiToHz(86), decay(0.018)), 0, 0.35)),
  },
  /** A sprite gives a soft "pyo". */
  bounce: {
    level: -9, voices: 4, priority: 1, minGapMs: 45,
    render: () => fadeOut(tone(0.16, (t) => midiToHz(62) * (1 + 0.55 * Math.min(1, t / 0.07)), decay(0.05, 0.004), (p) => Math.sin(p) + 0.25 * Math.sin(2 * p))),
  },
  /** The link of a chain: a cork pop with a plucked D. Play it with `step`. */
  pop: {
    level: -2, voices: 6, priority: 5, minGapMs: 35,
    render: () => {
      const y = buf(0.5);
      put(y, tone(0.09, (t) => 420 + 900 * Math.min(1, t / 0.03), decay(0.02, 0.001)), 0, 0.9);
      put(y, note('koto', 74, 0.5), 0.012, 0.8);
      put(y, tone(0.35, () => midiToHz(86), decay(0.09)), 0.012, 0.28);
      return fadeOut(y, 0.1);
    },
  },
  /** Squeezing: rubber that gets tighter. */
  squeeze: {
    level: -5, voices: 1, priority: 4, minGapMs: 200,
    render: () => {
      const y = tone(0.55, (t) => 170 + 330 * Math.pow(t / 0.55, 1.6) + 14 * Math.sin(TAU * 27 * t), (t) => Math.min(1, t / 0.05) * (0.5 + 0.5 * t), (p) => Math.tanh(2.2 * Math.sin(p)) + 0.3 * Math.sin(3 * p));
      const f = biquad('bandpass', 900, 0.8);
      return fadeOut(y.map((v) => f(v)), 0.04);
    },
  },
  /** The cannon: a big drum, a cork, and air after it. */
  launch: {
    level: 3, voices: 2, priority: 9, minGapMs: 120, duck: { db: -7, holdS: 0.16, releaseS: 0.35 },
    render: () => {
      const y = buf(1.1);
      put(y, hit('odaiko2', 0, 2, 1.1), 0, 1);
      put(y, tone(0.3, (t) => 55 + 190 * Math.exp(-t / 0.03), decay(0.1)), 0, 0.9);
      put(y, tone(0.1, (t) => 500 + 1300 * Math.min(1, t / 0.035), decay(0.024, 0.001)), 0, 0.8);
      put(y, air(0.7, 'bandpass', (t) => 3200 * Math.exp(-t / 0.3) + 500, 0.8, (t) => Math.min(1, t / 0.03) * Math.exp(-t / 0.17), 3), 0.02, 0.7);
      return fadeOut(y, 0.2);
    },
  },
  /** Something solid is hit. */
  hit: {
    level: 0, voices: 4, priority: 6, minGapMs: 50, duck: { db: -3, holdS: 0.04, releaseS: 0.15 },
    render: () => {
      const y = buf(0.6);
      put(y, hit('chudaiko', 2, 3, 0.6), 0, 1);
      put(y, hit('clap', 0, 0, 0.4), 0, 0.5);
      return fadeOut(y, 0.15);
    },
  },
  /** Fever starts: a rising sweep, a crash and the drum. */
  fever: {
    level: 2, voices: 1, priority: 10, minGapMs: 500, duck: { db: -9, holdS: 0.45, releaseS: 0.5 },
    render: () => {
      const y = buf(2.2);
      [74, 77, 79, 81, 84, 86].forEach((m, i) => put(y, note('koto', m, 0.8), 0.055 * i, 0.75));
      put(y, air(0.42, 'bandpass', (t) => 500 + 6500 * Math.pow(t / 0.42, 2), 1.2, (t) => Math.pow(t / 0.42, 1.5), 9), 0, 0.5);
      put(y, hit('odaiko', 1, 1, 1.7), 0.4, 1);
      put(y, hit('crash', 0, 0, 1.8), 0.4, 0.55);
      put(y, note('koto', 86, 1.2), 0.4, 0.6);
      return fadeOut(y, 0.5);
    },
  },
  /** Win: the festival's closing beat, flute on top. */
  win: {
    level: 1, voices: 1, priority: 10, minGapMs: 1000, duck: { db: -12, holdS: 1.6, releaseS: 0.8 },
    render: () => {
      const y = buf(3);
      const mel = [[74, 0, 0.14], [77, 0.16, 0.14], [79, 0.32, 0.14], [81, 0.48, 0.3], [79, 0.8, 0.14], [81, 0.96, 0.14], [86, 1.12, 1.4]];
      for (const [m, at, len] of mel) {
        const x = note('fue', m, len + 0.08);
        put(y, fadeOut(x, 0.06), at, 0.7);
        put(y, note('koto', m, 0.9), at, 0.6);
        put(y, note('koto', m - 12, 0.9), at, 0.4);
      }
      for (const [at, g] of [[0, 0.7], [0.48, 0.7], [0.96, 0.6], [1.12, 1]]) put(y, hit('odaiko2', 0, 1, 1.5), at, g);
      for (const at of [0.16, 0.32, 0.8, 0.96]) put(y, hit('shime', 2, 7, 0.4), at, 0.5);
      put(y, hit('crash', 0, 0, 1.8), 1.12, 0.4);
      return fadeOut(y, 0.9);
    },
  },
  /** Lose: the same tune loses its air. Short, and not cruel. */
  lose: {
    level: -2, voices: 1, priority: 10, minGapMs: 1000, duck: { db: -12, holdS: 1.0, releaseS: 0.8 },
    render: () => {
      const y = buf(1.7);
      [[81, 0], [79, 0.2], [77, 0.4], [74, 0.62]].forEach(([m, at], i) => put(y, note('koto', m - 12, 1), at, 0.8 - 0.08 * i));
      put(y, tone(0.6, (t) => midiToHz(74) * Math.pow(2, -0.6 * Math.max(0, t - 0.1)), (t) => Math.min(1, t / 0.02) * Math.max(0, 1 - t / 0.6)), 0.62, 0.35);
      put(y, hit('odaiko', 2, -2, 1), 0.62, 0.6);
      return fadeOut(y, 0.4);
    },
  },
};
