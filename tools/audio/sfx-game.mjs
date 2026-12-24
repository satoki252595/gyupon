// The effects of the plaza: catching friends, walls, the bell, the giant, the last loop. Small
// things are short and quiet; only the giant and the last loop use the big drums.
import { midiToHz } from './lib.mjs';

const TAU = 2 * Math.PI;
const soft = (p) => Math.tanh(2 * Math.sin(p));

export const more = ({ put, buf, fadeOut, tone, air, steady, hit, note, decay }) => ({
  /** A friend comes into the loop, the number grows: a dry little pluck. With `step`. */
  tick: {
    level: -10, voices: 3, priority: 1, minGapMs: 30,
    render: () => fadeOut(put(tone(0.12, () => midiToHz(86), decay(0.022)), hit('clave', 0, 3, 0.08), 0, 0.3)),
  },
  /** Five pushers or more: the cannon with a crack. */
  launchbig: {
    level: 4, voices: 1, priority: 9, minGapMs: 120, duck: { db: -8, holdS: 0.2, releaseS: 0.4 },
    render: () => {
      const y = buf(1.3);
      put(y, hit('odaiko', 0, 2, 1.3), 0, 0.7);
      put(y, hit('chudaiko', 2, 2, 0.7), 0, 1.2);
      put(y, hit('clap', 1, -3, 0.4), 0, 0.6);
      put(y, tone(0.35, (t) => 140 + 420 * Math.exp(-t / 0.035), decay(0.1), soft), 0, 0.7);
      put(y, tone(0.11, (t) => 420 + 1500 * Math.min(1, t / 0.04), decay(0.028, 0.001)), 0, 0.8);
      put(y, air(0.9, 'bandpass', (t) => 3600 * Math.exp(-t / 0.35) + 500, 0.8, (t) => Math.min(1, t / 0.03) * Math.exp(-t / 0.22), 4), 0.02, 0.8);
      return fadeOut(y, 0.25);
    },
  },
  /** A friend joins the flight: koto and a small gong, climbing with `step`. */
  join: {
    level: 0, voices: 5, priority: 7, minGapMs: 40,
    render: () => {
      const y = buf(0.75);
      put(y, note('koto', 74, 0.75), 0, 0.9);
      put(y, note('koto', 81, 0.6), 0.045, 0.55);
      put(y, hit('kane', 1, 5, 0.5), 0, 0.3);
      put(y, tone(0.09, (t) => 400 + 1000 * Math.min(1, t / 0.03), decay(0.02, 0.001)), 0, 0.6);
      return fadeOut(y, 0.15);
    },
  },
  /** The wall gives a push: a spring and a bright fifth. */
  bank: {
    level: 0, voices: 2, priority: 7, minGapMs: 80,
    render: () => {
      const y = buf(0.7);
      put(y, tone(0.3, (t) => 300 + 500 * t / 0.3 + 90 * Math.sin(TAU * 32 * t) * Math.exp(-t / 0.1), decay(0.1), soft), 0, 0.45);
      put(y, hit('chudaiko', 1, 5, 0.5), 0, 0.7);
      put(y, note('koto', 86, 0.6), 0.03, 0.6);
      put(y, note('koto', 93, 0.5), 0.09, 0.5);
      return fadeOut(y, 0.12);
    },
  },
  /** A tied bunch goes off together: a fast run upwards. */
  alljoin: {
    level: 1, voices: 1, priority: 8, minGapMs: 250, duck: { db: -4, holdS: 0.15, releaseS: 0.3 },
    render: () => {
      const y = buf(1.2);
      [74, 77, 79, 81, 84, 86, 89].forEach((m, i) => put(y, note('koto', m, 0.8), 0.036 * i, 0.7));
      put(y, hit('clap', 2, 0, 0.4), 0.24, 0.6);
      put(y, hit('kane', 2, 5, 0.8), 0.24, 0.5);
      return fadeOut(y, 0.3);
    },
  },
  /** Three of one kind are tied up: a cord pulled tight, two notes up. */
  bunch: {
    level: -3, voices: 1, priority: 5, minGapMs: 200,
    render: () => {
      const y = buf(0.6);
      put(y, tone(0.2, (t) => 260 + 420 * (t / 0.2) ** 2, (t) => Math.min(1, t / 0.02) * Math.max(0, 1 - t / 0.2), soft), 0, 0.4);
      put(y, note('koto', 79, 0.45), 0.14, 0.8);
      put(y, note('koto', 84, 0.4), 0.22, 0.8);
      return fadeOut(y, 0.12);
    },
  },
  /** Heads bump: two wooden knocks and a wobble. Funny, not a buzzer. */
  bonk: {
    level: -1, voices: 1, priority: 6, minGapMs: 200,
    render: () => {
      const y = buf(0.7);
      put(y, hit('fuchi', 0, -4, 0.3), 0, 1);
      put(y, hit('fuchi', 1, -7, 0.3), 0.085, 0.8);
      put(y, tone(0.5, (t) => 520 * Math.pow(2, -t * 1.1) * (1 + 0.05 * Math.sin(TAU * 13 * t)), (t) => Math.min(1, t / 0.02) * Math.max(0, 1 - t / 0.5)), 0.13, 0.4);
      return fadeOut(y, 0.08);
    },
  },
  /** Too few: a giggle. */
  tickle: {
    level: -5, voices: 1, priority: 3, minGapMs: 200,
    render: () => {
      const y = buf(0.42);
      [0, 0.1, 0.2].forEach((at, i) => put(y, tone(0.09, (t) => midiToHz(79 + i * 2) * (1 + 0.3 * t / 0.09), decay(0.035, 0.004)), at, 0.8));
      return fadeOut(y);
    },
  },
  /** Stuck on a chestnut. */
  stuck: {
    level: -2, voices: 1, priority: 6, minGapMs: 200,
    render: () => {
      const y = buf(0.6);
      put(y, hit('kodaiko', 0, -3, 0.5), 0, 0.9);
      put(y, tone(0.35, (t) => 330 * Math.pow(2, -1.6 * t / 0.35), (t) => Math.min(1, t / 0.01) * Math.max(0, 1 - t / 0.35), soft), 0.02, 0.35);
      return fadeOut(y, 0.1);
    },
  },
  /** A chestnut breaks. */
  smash: {
    level: -1, voices: 2, priority: 7, minGapMs: 100,
    render: () => {
      const y = buf(0.8);
      put(y, hit('chudaiko', 2, 2, 0.7), 0, 0.9);
      put(y, hit('clap', 0, -4, 0.4), 0, 0.8);
      put(y, hit('clave', 1, -3, 0.3), 0.03, 0.6);
      put(y, air(0.4, 'highpass', steady(2500), 0.7, (t) => Math.exp(-t / 0.07), 12), 0, 0.5);
      return fadeOut(y, 0.2);
    },
  },
  /** The big bell: round, long, in D. */
  bell: {
    level: 1, voices: 1, priority: 8, minGapMs: 300, duck: { db: -5, holdS: 0.25, releaseS: 0.5 },
    render: () => {
      const y = buf(2.2);
      for (const [r, g, d] of [[1, 1, 0.7], [2.01, 0.55, 0.45], [2.76, 0.4, 0.3], [4.1, 0.22, 0.18]]) put(y, tone(2.2, (t) => midiToHz(86) * r * (1 + 0.0015 * Math.sin(TAU * 5 * t)), decay(d)), 0, 0.4 * g);
      put(y, hit('kane', 2, 5, 0.9), 0, 0.6);
      put(y, hit('kane', 1, 5, 0.9), 0.13, 0.35);
      return fadeOut(y, 0.6);
    },
  },
  /** The wrong one bounces off the giant's belly. */
  gianthit: {
    level: 0, voices: 1, priority: 6, minGapMs: 200,
    render: () => {
      const y = buf(0.8);
      put(y, hit('chudaiko', 1, 4, 0.6), 0, 1);
      put(y, hit('clap', 2, -5, 0.3), 0, 0.4);
      put(y, tone(0.4, (t) => 320 + 150 * Math.sin(TAU * 9 * t) * Math.exp(-t / 0.15), decay(0.14), soft), 0, 0.5);
      return fadeOut(y, 0.2);
    },
  },
  /** Breath held before the giant is hit; plays through the slow motion. */
  rise: {
    level: -1, voices: 1, priority: 8, minGapMs: 500, duck: { db: -10, holdS: 0.5, releaseS: 0.3 },
    render: () => {
      const y = buf(0.95);
      put(y, air(0.95, 'bandpass', (t) => 350 + 5200 * (t / 0.95) ** 2.4, 1.4, (t) => (t / 0.95) ** 1.4, 21), 0, 0.9);
      put(y, tone(0.95, (t) => 146.8 * Math.pow(2, 2 * (t / 0.95) ** 1.5), (t) => 0.5 * (t / 0.95), soft), 0, 0.35);
      return fadeOut(y, 0.03);
    },
  },
  /** The giant goes: the largest drum of the game, a crash and a shout of koto. */
  giantgo: {
    level: 5, voices: 1, priority: 10, minGapMs: 400, duck: { db: -12, holdS: 0.5, releaseS: 0.6 },
    render: () => {
      const y = buf(2.4);
      put(y, hit('odaiko', 0, -2, 2.2), 0, 0.7);
      put(y, hit('chudaiko', 0, -1, 1), 0, 1.2);
      put(y, hit('clap', 0, 0, 0.4), 0, 0.8);
      put(y, hit('odaiko2', 0, -1, 1.6), 0.004, 0.8);
      put(y, tone(0.7, (t) => 38 + 150 * Math.exp(-t / 0.05), decay(0.25)), 0, 1);
      put(y, hit('crash', 0, 0, 2.2), 0, 0.5);
      put(y, hit('clap', 3, -2, 0.4), 0, 0.6);
      [74, 81, 86, 89, 93].forEach((m, i) => put(y, note('koto', m, 1.2), 0.09 + 0.05 * i, 0.55));
      return fadeOut(y, 0.7);
    },
  },
  /** A guest arrives: hyoshigi clappers and a drum. */
  event: {
    level: 0, voices: 1, priority: 8, minGapMs: 400, duck: { db: -5, holdS: 0.4, releaseS: 0.4 },
    render: () => {
      const y = buf(1.4);
      put(y, hit('clave', 0, -2, 0.4), 0, 0.9);
      put(y, hit('clave', 1, -2, 0.4), 0.17, 1);
      put(y, hit('odaiko2', 0, 0, 1), 0.34, 0.9);
      put(y, note('koto', 81, 0.9), 0.34, 0.6);
      put(y, note('koto', 86, 0.9), 0.4, 0.6);
      return fadeOut(y, 0.3);
    },
  },
  /** The parade: three calls of the whistle and small drums. */
  parade: {
    level: 0, voices: 1, priority: 8, minGapMs: 400, duck: { db: -5, holdS: 0.7, releaseS: 0.4 },
    render: () => {
      const y = buf(1.5);
      for (const [m, at, len] of [[86, 0, 0.12], [86, 0.16, 0.12], [89, 0.32, 0.12], [86, 0.48, 0.12], [93, 0.64, 0.45]]) put(y, fadeOut(note('fue', m, len + 0.06), 0.05), at, 0.75);
      for (const [at, g] of [[0, 0.8], [0.16, 0.5], [0.32, 0.8], [0.48, 0.5], [0.64, 1]]) put(y, hit('shime', 2, 7, 0.4), at, g * 0.7);
      return fadeOut(y, 0.3);
    },
  },
  /** Power flies into the lantern. */
  store: {
    level: -3, voices: 2, priority: 5, minGapMs: 120,
    render: () => {
      const y = buf(0.6);
      put(y, tone(0.22, (t) => 600 + 1400 * (t / 0.22) ** 1.5, (t) => Math.min(1, t / 0.03) * Math.max(0, 1 - t / 0.22)), 0, 0.35);
      put(y, note('koto', 86, 0.4), 0.18, 0.7);
      put(y, note('koto', 98, 0.3), 0.22, 0.45);
      return fadeOut(y, 0.12);
    },
  },
  /** One more light towards the fever. With `step`. */
  streak: {
    level: -4, voices: 2, priority: 5, minGapMs: 120,
    render: () => fadeOut(put(put(buf(0.5), hit('kane', 1, 5, 0.5), 0, 0.5), note('koto', 81, 0.45), 0, 0.7), 0.1),
  },
  /** The cord is not back yet. */
  norope: {
    level: -6, voices: 1, priority: 3, minGapMs: 200,
    render: () => fadeOut(put(put(buf(0.35), tone(0.13, (t) => 480 - 1000 * t, decay(0.05), soft), 0, 0.5), tone(0.16, (t) => 380 - 800 * t, decay(0.06), soft), 0.12, 0.5)),
  },
  /** The last loop is called: a roll that opens. */
  finalestart: {
    level: 1, voices: 1, priority: 10, minGapMs: 800, duck: { db: -10, holdS: 0.9, releaseS: 0.5 },
    render: () => {
      const y = buf(2.2);
      for (let i = 0, at = 0; i < 13; i++) { put(y, hit(i % 2 ? 'chudaiko' : 'kodaiko', i % 3, i * 0.3, 0.5), at, 0.35 + 0.05 * i); at += 0.115 - 0.0045 * i; }
      put(y, hit('odaiko', 1, 0, 1.2), 1.14, 1);
      [74, 81, 86].forEach((m) => put(y, note('koto', m, 1), 1.14, 0.55));
      put(y, hit('clap', 0, 0, 0.4), 1.14, 0.6);
      return fadeOut(y, 0.4);
    },
  },
  // ---- the pieces of the night stages
  /** The points of a shot drop into the score: two small coins. */
  paid: {
    level: -7, voices: 2, priority: 3, minGapMs: 90,
    render: () => fadeOut(put(put(buf(0.4), note('koto', 86, 0.22), 0, 0.6), note('koto', 93, 0.3), 0.055, 0.7), 0.08),
  },
  /** A water balloon bursts. */
  balloon: {
    level: 0, voices: 2, priority: 7, minGapMs: 60,
    render: () => {
      const y = buf(0.6);
      put(y, air(0.12, 'bandpass', (t) => 2600 * Math.exp(-t / 0.05) + 600, 0.7, decay(0.03, 0.001), 41), 0, 1.2);
      put(y, tone(0.14, (t) => 700 * Math.exp(-t / 0.04) + 160, decay(0.04, 0.001), soft), 0, 0.7);
      put(y, note('koto', 88, 0.5), 0.05, 0.6);
      put(y, air(0.3, 'highpass', steady(4200), 0.7, decay(0.07, 0.01), 42), 0.04, 0.35);
      return fadeOut(y, 0.12);
    },
  },
  /** The skin of a drum throws somebody back. With `step`. */
  drum: {
    level: 1, voices: 3, priority: 7, minGapMs: 50,
    render: () => fadeOut(put(put(put(buf(0.7), hit('chudaiko', 0, 2, 0.7), 0, 1), hit('fuchi', 0, 3, 0.3), 0.002, 0.35), note('koto', 74, 0.5), 0.01, 0.35), 0.15),
  },
  /** Through the gate: small bells that shiver upwards. */
  gate: {
    level: -1, voices: 2, priority: 7, minGapMs: 100,
    render: () => {
      const y = buf(1);
      [84, 88, 91, 96].forEach((m, i) => { put(y, note('koto', m, 0.7), 0.045 * i, 0.6); put(y, hit('kane', 1, 5 + i, 0.4), 0.045 * i, 0.16); });
      return fadeOut(y, 0.3);
    },
  },
  /** The wrong colour, the wrong way: it only wobbles. */
  no: {
    level: -5, voices: 1, priority: 4, minGapMs: 200,
    render: () => fadeOut(put(buf(0.4), tone(0.36, (t) => 210 + 70 * Math.sin(TAU * 11 * t) * Math.exp(-t / 0.12), decay(0.11, 0.006), soft), 0, 0.8), 0.06),
  },
  /** A lantern catches light: a soft breath and a clear note. */
  lantern: {
    level: -1, voices: 2, priority: 7, minGapMs: 80,
    render: () => {
      const y = buf(0.9);
      put(y, air(0.3, 'lowpass', steady(520), 0.7, (t) => Math.min(1, t / 0.03) * Math.exp(-t / 0.08), 43), 0, 1.6);
      put(y, note('koto', 79, 0.8), 0.05, 0.8);
      put(y, note('koto', 86, 0.7), 0.11, 0.5);
      return fadeOut(y, 0.25);
    },
  },
  /** One eye opens: a snore that trips. */
  stir: {
    level: -4, voices: 1, priority: 5, minGapMs: 150,
    render: () => fadeOut(put(put(buf(0.5), tone(0.3, (t) => 150 + 60 * t / 0.3 + 14 * Math.sin(TAU * 26 * t), (t) => Math.min(1, t / 0.05) * Math.max(0, 1 - t / 0.3), soft), 0, 0.6), note('koto', 81, 0.3), 0.24, 0.7), 0.08),
  },
  /** Good morning: a whistle that runs up, and a chord. */
  wake: {
    level: 0, voices: 1, priority: 7, minGapMs: 150,
    render: () => {
      const y = buf(0.9);
      put(y, tone(0.22, (t) => 700 + 1100 * (t / 0.22) ** 2, (t) => Math.min(1, t / 0.02) * Math.max(0, 1 - t / 0.22)), 0, 0.35);
      [79, 84, 88].forEach((m, i) => put(y, note('koto', m, 0.7), 0.2 + 0.03 * i, 0.6));
      return fadeOut(y, 0.2);
    },
  },
  /** Heave-ho: wood on wood and two steps up. */
  push: {
    level: 0, voices: 2, priority: 7, minGapMs: 80,
    render: () => {
      const y = buf(0.8);
      put(y, hit('fuchi', 0, -5, 0.3), 0, 0.9);
      put(y, hit('chudaiko', 1, 0, 0.6), 0, 0.8);
      put(y, note('koto', 74, 0.4), 0.05, 0.6);
      put(y, note('koto', 81, 0.5), 0.17, 0.7);
      return fadeOut(y, 0.15);
    },
  },
  /** The shrine is home. */
  arrive: {
    level: 2, voices: 1, priority: 9, minGapMs: 500, duck: { db: -7, holdS: 0.5, releaseS: 0.5 },
    render: () => {
      const y = buf(1.6);
      put(y, hit('odaiko', 1, 0, 1.2), 0, 0.8);
      [74, 79, 83, 86].forEach((m, i) => { put(y, note('koto', m, 1), 0.11 * i, 0.7); put(y, hit('chudaiko', i % 3, i, 0.4), 0.11 * i, 0.4); });
      put(y, hit('clap', 0, 0, 0.4), 0.44, 0.6);
      put(y, hit('kane', 2, 5, 0.9), 0.44, 0.4);
      return fadeOut(y, 0.4);
    },
  },
  /** The boss takes it. */
  bossHit: {
    level: 2, voices: 1, priority: 8, minGapMs: 120, duck: { db: -5, holdS: 0.15, releaseS: 0.3 },
    render: () => {
      const y = buf(1.1);
      put(y, hit('odaiko2', 0, 2, 0.9), 0, 0.9);
      put(y, hit('kane', 2, -2, 0.9), 0, 0.5);
      put(y, tone(0.4, (t) => 300 + 260 * Math.sin(TAU * 7 * t) * Math.exp(-t / 0.12), decay(0.12), soft), 0.02, 0.35);
      put(y, note('koto', 86, 0.6), 0.06, 0.5);
      return fadeOut(y, 0.25);
    },
  },
  /** Everybody flies: the giant's drum twice, long air, all strings. */
  finale: {
    level: 5, voices: 1, priority: 10, minGapMs: 800, duck: { db: -12, holdS: 0.7, releaseS: 0.9 },
    render: () => {
      const y = buf(3.2);
      put(y, hit('odaiko', 0, -3, 2.2), 0, 1);
      put(y, hit('odaiko2', 0, -2, 1.6), 0.006, 0.9);
      put(y, tone(0.9, (t) => 34 + 170 * Math.exp(-t / 0.06), decay(0.32)), 0, 1);
      put(y, hit('crash', 0, -1, 2.8), 0, 0.6);
      put(y, air(1.8, 'bandpass', (t) => 5000 * Math.exp(-t / 0.7) + 400, 0.7, (t) => Math.min(1, t / 0.04) * Math.exp(-t / 0.5), 31), 0.03, 0.8);
      [74, 77, 81, 84, 86, 89, 93, 98].forEach((m, i) => put(y, note('koto', m, 1.4), 0.12 + 0.055 * i, 0.5));
      put(y, hit('odaiko2', 1, 0, 1.4), 0.62, 0.8);
      return fadeOut(y, 1);
    },
  },
});
