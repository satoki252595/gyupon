// "Yomatsuri" - the festival track of gyupon: 126 bpm, 40 bars (76 s), D minor pentatonic
// (min'yo scale): tune | tune, fuller | lift to F major | break: drums and koto alone, then a
// long build | everybody.
// Written for this project. calm = flute, koto, light drums; fever = the whole festival band.
import { compress, eq, line, room, rootAbove, Song, voicing, widen } from '../engine.mjs';

export const info = { bpm: 126, bars: 40, beatsPerBar: 4 };

const CH = {
  Dm: [2, 5, 9], C: [0, 4, 7], Bb: [10, 2, 5], Am: [9, 0, 4], F: [5, 9, 0], Gm: [7, 10, 2], A: [9, 1, 4], As: [9, 2, 4],
};
// one entry a bar; 'X/Y' = half a bar each
const CHORDS = [
  'Dm', 'Dm', 'C', 'Dm', 'Bb', 'C', 'Am', 'Dm',
  'Dm', 'Dm', 'C', 'Dm', 'Bb', 'C', 'Am', 'Dm',
  'F', 'C', 'Gm', 'Dm', 'Bb', 'F', 'Gm', 'As/A',
  'Gm', 'Gm', 'Dm', 'Dm', 'Bb', 'C', 'Am', 'As/A',
  'Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb/C', 'As/A',
];

const MELODY = `
 a5:6^c6 c6:2 a5:4 g5:2 f5:2 | g5:2 a5:2 d5:4 d5:2 f5:2 g5:4 | g5:6^a5 a5:2 g5:4 e5:2 c5:2 | d5:2 f5:2 d5:8 r:4 |
 d6:6^f6 c6:2 d6:4 f6:4 | c6:4 d6:2 c6:2 g5:4 a5:2 c6:2 | a5:6^c6 g5:2 e5:4 g5:4 | a5:8 r:4 a5:2 c6:2 |
 a5:6^c6 c6:2 a5:4 g5:2 f5:2 | g5:2 a5:2 d5:4 d5:2 f5:2 g5:4 | g5:6^a5 a5:2 g5:4 e5:2 c5:2 | d5:2 f5:2 d5:8 r:4 |
 d6:6^f6 c6:2 d6:4 f6:4 | e6:4 d6:2 c6:2 d6:4 e6:4 | f6:2 e6:2 d6:2 c6:2 a5:4 c6:4 | d6:10^f6 r:6 |
 c6:3 a5:3 f5:2 a5:4 c6:4 | d6:3^e6 c6:3 g5:2 g5:8 | bb5:3 a5:3 g5:2 d5:4 g5:4 | a5:12^c6 r:4 |
 f6:3 d6:3 bb5:2 d6:4 f6:4 | c6:3 a5:3 c6:2 f6:8^g6 | d6:3 c6:3 bb5:2 a5:4 g5:4 | a5:4 c#6:4 e6:8^f6 |
 g5:12^a5 r:4 | bb5:4 a5:4 g5:8 | a5:12 r:4 | r:16 |
 d6:8 c6:4 bb5:4 | c6:8 g5:4 e5:4 | a5:4 c6:4 e6:4 c6:4 | c#6:4 e6:4 g6:4^a6 e6:4 |
 d6:1 r:1 d6:2 c6:2 a5:2 d6:4 r:4 | a5:1 r:1 a5:2 g5:2 f5:2 a5:4 r:4 | f5:2 g5:2 a5:2 c6:2 d6:8^f6 | c6:2 d6:2 e6:2 g6:2 e6:8 |
 d6:1 r:1 d6:2 c6:2 a5:2 d6:4 r:4 | f6:2 d6:2 c6:2 d6:2 a5:4 r:4 | d6:4 f6:4 e6:4 g6:4 | a6:6 r:10`;

/** Answers of the koto where the flute rests. */
const ANSWERS = [
  [3, 'r:12 a4:1 c5:1 d5:2'], [7, 'r:8 d5:1 f5:1 a5:2 r:4'], [11, 'r:12 a4:1 c5:1 d5:2'], [15, 'r:10 d5:1 f5:1 g5:1 a5:1 c6:2'],
  [19, 'r:12 f5:1 g5:1 a5:2'], [24, 'r:12 g4:1 a4:1 d5:2'], [26, 'r:12 d5:1 f5:1 g5:1 a5:1'], [27, 'a5:2 g5:1 f5:1 d5:4 r:4 d5:1 f5:1 a5:2'], [32, 'r:12 d5:1 c5:1 a4:1 g4:1'], [33, 'r:12 a4:1 c5:1 d5:1 f5:1'], [36, 'r:12 d5:1 c5:1 a4:1 g4:1'], [37, 'r:12 a4:1 c5:1 d5:1 f5:1'],
  [39, 'r:6 a5:1 g5:1 e5:1 d5:1 c#5:1 a4:1 g4:1 e4:1 r:2'],
];

/** The chord sounding at a 16th. */
function chordAt(step) {
  const c = CHORDS[Math.floor(step / 16)].split('/');
  return CH[c[Math.floor(((step % 16) / 16) * c.length)]];
}

export function render() {
  const s = new Song({ ...info, seed: 126 });
  const melody = line(MELODY.trim());
  if (melody.at(-1).pos > s.steps) throw new Error('melody too long');

  // ---- flute (both layers), a second one a chord tone lower (fever)
  s.blow('fue', 'fue', melody, { pan: 0.05 });
  const lower = melody.filter((n) => n.len >= 2).map((n) => {
    const pcs = chordAt(n.pos);
    let m = n.midi - 3;
    while (!pcs.includes(((m % 12) + 12) % 12)) m--;
    return { ...n, midi: m, grace: null };
  });
  s.blow('fue2', 'fue', lower.map((n) => (n.midi < 71 ? { ...n, midi: n.midi + 12 } : n)), { pan: -0.35, breath: 0.03, vibrato: 0.15 });

  // ---- koto: broken chords in 8ths, a different figure in each part
  const FIG = [[0, 2, 4, 3, 2, 4, 3, 1], [0, 2, 4, 3, 2, 4, 3, 1], [0, 3, 4, 2, 5, 4, 3, 2], [0, 1, 2, 3, 4, 5, 6, 4], [0, 4, 2, 4, 1, 4, 3, 4]];
  for (let st = 0; st < s.steps; st += 2) {
    const v = voicing(chordAt(st), 50, 7);
    const k = (st / 2) % 8;
    s.pluck('koto', 'koto', v[FIG[Math.floor(st / 128)][k]], st, { len: 6, vel: k === 0 ? 0.95 : k % 2 ? 0.62 : 0.76, pan: -0.3 + 0.05 * k });
  }
  for (const [bar, t] of ANSWERS) for (const n of line(t, bar)) s.pluck('answer', 'koto', n.midi, n.pos, { len: n.len + 5, vel: 0.95, pan: 0.3 });

  // ---- shamisen: gallop on root and fifth (fever), and the tune an octave below
  const GALLOP = 'x.xxx.xxx.xxx.x.';
  for (let st = 0; st < s.steps; st++) {
    if (GALLOP[st % 16] !== 'x') continue;
    const pcs = chordAt(st);
    const r = rootAbove(pcs, 50);
    const note = st % 4 === 0 ? r : st % 4 === 3 ? r + 12 : r + 7;
    s.pluck('shami', 'shami', note, st, { len: 1.1, vel: st % 4 === 0 ? 1 : 0.68, pan: 0.42, release: 0.05, ms: 3 });
  }
  for (const n of melody) s.pluck('shamitune', 'shami', n.midi - 12, n.pos, { len: Math.min(n.len, 4) * 0.95, vel: 1, pan: -0.12, release: 0.08 });

  // ---- bass
  for (let bar = 0; bar < s.bars; bar++) {
    const b = bar * 16;
    const root = (st) => rootAbove(chordAt(st), 33);
    const mid = root(b + 8);
    s.bass('basscalm', root(b), b, 6, { vel: 0.9 });
    s.bass('basscalm', mid, b + 8, 5, { vel: 0.8 });
    if (bar % 2) s.bass('basscalm', mid + 7 > 48 ? mid - 5 : mid + 7, b + 14, 2, { vel: 0.7 });
    for (let k = 0; k < 8; k++) {
      const st = b + 2 * k;
      s.bass('bassfever', root(st) + (k % 2 ? 12 : 0), st, k % 2 ? 1.4 : 1.9, { vel: k % 2 ? 0.7 : 1, drive: 2.2 });
    }
  }
  for (let st = 0; st < s.steps; st += 8) s.pad('pad', voicing(chordAt(st), 57, 4), st, 8, { cutoff: 1300, attack: 0.05, release: 0.12 });

  // ---- drums: calm
  const part = (f) => Array.from({ length: s.bars }, (_, bar) => f(bar, Math.floor(bar / 8), bar % 8));
  s.drums('odaiko', 'odaiko', part((_b, p, i) => (i === 7 ? '9...6...8..68...' : p === 3 ? '9...............' : p === 4 ? '9.......9..6....' : i % 2 ? '8.......6...5...' : '9.......7.......')), { ms: 3 });
  s.drums('shime', 'shime', part((_b, p, i) => (i === 7 ? '7.4.7.4.76767889' : p === 3 ? (i < 4 ? '............4.4.' : '5.3.5.3.5.3.5.35') : p === 4 ? '7...4.4.7...4.4.' : '7.4.7.447.4.7.44')), { tune: 7, pan: 0.22, spread: 0.1 });
  s.drums('kane', 'kane', part((_b, _p, i) => (i % 4 === 3 ? '8...5.5.8.5.5.5.' : '8...5.5.8...5.5.')), { tune: 5, pan: -0.45, ms: 3 });
  s.drums('fuchi', 'fuchi', part((_b, p, i) => (p === 4 ? '....6.......6.6.' : i % 2 ? '....5.....4.5...' : '....5.......5...')), { pan: 0.35 });

  // ---- drums: fever. "don don do-don-ga-don", rolling shime, claps on two and four
  s.drums('don', 'odaiko2', part((_b, p, i) => (i === 7 ? '9...9...9.9.9999' : p === 3 ? (i < 4 ? '9.....9...9.....' : '9...9...9...9...') : p === 4 && i % 4 < 2 ? '9..9..9...9.9...' : '9...8...9...8...')), { gain: 1, ms: 2 });
  s.drums('don', 'odaiko', part((_b, _p, i) => (i % 4 === 0 ? '9...............' : i % 2 ? '........8.......' : '8...............')), { gain: 0.8, ms: 2 });
  s.drums('chu', 'chudaiko', part((_b, p, i) => (i === 7 ? '6.6.7.7.88889999' : p === 3 ? (i < 4 ? (i % 2 ? '..88..8.88..8888' : '..77..7.77.7.7..') : '6.6.6.6.6.6.6.66') : p === 4 ? '..7..7..7.7.7.77' : '..6...6...6.7.6.')), { pan: -0.25, spread: 0.15 });
  s.drums('chu', 'kodaiko', part((_b, _p, i) => (i % 4 === 3 ? '......6.....7788' : '......5.......6.')), { pan: 0.3, spread: 0.15 });
  s.drums('shime2', 'shime', part((_b, p, i) => (i === 7 ? '7575767687878999' : p === 3 ? (i < 4 ? '....7.......7...' : '5353535353535353') : '7354735573547355')), { tune: 7, pan: 0.22, spread: 0.1, ms: 3 });
  s.drums('clap', 'clap', part((_b, _p, i) => (i % 4 === 3 ? '....9.......9.8.' : '....9.......9...')), { spread: 0.5, ms: 7 });
  s.drums('clap', 'clap', part(() => '....7.......7...'), { spread: 0.9, ms: 14, tune: -1.5, gain: 0.7 });
  s.drums('cym', 'crash', part((_b, _p, i) => (i === 0 ? '7...............' : '................')), { pan: 0.15 });
  s.drums('clave', 'clave', part((_b, p, i) => (p === 2 ? '6..6..6...6.6...' : i % 4 === 3 ? '........6.6.6...' : '................')), { pan: 0.5 });

  // ---- shaping the buses
  eq(s.bus('fue'), [['highpass', 380], ['peak', 3200, 0.9, 2], ['highshelf', 9000, 0.7, 2]]);
  eq(s.bus('fue2'), [['highpass', 380], ['peak', 2500, 0.9, -2]]);
  eq(s.bus('koto'), [['highpass', 130], ['highshelf', 5000, 0.7, 3]]);
  eq(s.bus('answer'), [['highpass', 180], ['highshelf', 5000, 0.7, 3]]);
  eq(s.bus('shami'), [['highpass', 160], ['peak', 1800, 0.8, 3]]);
  eq(s.bus('shamitune'), [['highpass', 220], ['peak', 1500, 0.8, 2], ['highshelf', 6000, 0.7, 3]]);
  eq(s.bus('odaiko'), [['highpass', 38], ['lowshelf', 90, 0.7, 2]]);
  eq(s.bus('don'), [['highpass', 38], ['peak', 70, 0.9, 3], ['peak', 300, 0.9, -3], ['peak', 3000, 0.7, 3]]);
  eq(s.bus('chu'), [['highpass', 70], ['peak', 400, 0.8, -2], ['peak', 3500, 0.7, 3]]);
  for (const b of ['shime', 'shime2']) eq(s.bus(b), [['highpass', 260], ['peak', 4500, 0.7, 3]]);
  eq(s.bus('kane'), [['highpass', 900]]);
  eq(s.bus('pad'), [['highpass', 200]]);
  compress(s.bus('don'), { threshold: -12, ratio: 3, attack: 0.012, release: 0.12 });
  compress(s.bus('fue'), { threshold: -16, ratio: 2, attack: 0.008, release: 0.12 });
  for (const b of ['koto', 'answer', 'pad', 'fue2']) widen(s.bus(b), 1.6);

  // ---- two mixes of the same performance; auto = one value for each 8 bars
  const yard = room({ seconds: 1.1, bright: 7500, pre: 0.016, early: 0.7 });
  const calm = s.mix({
    fue: { lu: 0, verb: 0.34, auto: [-1, 0, 1, -2, 0] },
    koto: { lu: -4, verb: 0.3, auto: [0, 0, 1, 2, -2] },
    answer: { lu: -5, verb: 0.35 },
    pad: { lu: -13, verb: 0.2, auto: [-8, -2, 1, 0, -10] },
    basscalm: { lu: -7, verb: 0.02, auto: [-1, 0, 1, -8, -1] },
    odaiko: { lu: -6, verb: 0.2, auto: [-1, 0, 0, -2, 1] },
    shime: { lu: -12, verb: 0.2, auto: [-6, 0, 0, -5, -3] },
    kane: { lu: -17, verb: 0.25, auto: [-40, 0, 2, -40, -3] },
    fuchi: { lu: -14, verb: 0.25, auto: [0, 0, -3, -40, 0] },
  }, { room: yard });
  const fever = s.mix({
    fue: { lu: -0.5, verb: 0.26, auto: [-1, 0, 0.5, -2, 0] },
    fue2: { lu: -8, verb: 0.3, auto: [-12, 0, 1, -12, 0] },
    shamitune: { lu: -5, verb: 0.16, auto: [0, 0, -4, -40, 1] },
    koto: { lu: -9, verb: 0.24 },
    answer: { lu: -7, verb: 0.3 },
    shami: { lu: -10, verb: 0.12, auto: [0, 0, 1, -40, 2] },
    pad: { lu: -13, verb: 0.2, auto: [-3, 0, 2, 1, -12] },
    bassfever: { lu: -6, verb: 0.02, auto: [0, 0, 1, -7, -3] },
    don: { lu: -3, verb: 0.14, auto: [-1, 0, 0, 1, 1] },
    chu: { lu: -7, verb: 0.2, auto: [-3, 0, 0, 3, 2] },
    shime2: { lu: -9, verb: 0.16, auto: [-2, 0, 1, -2, -1] },
    kane: { lu: -14, verb: 0.2, auto: [0, 0, 2, -40, -2] },
    clap: { lu: -8, verb: 0.24, auto: [-3, 0, 1, -40, -40] },
    cym: { lu: -14, verb: 0.2 },
    clave: { lu: -15, verb: 0.25 },
  }, { room: yard });
  const glue = { level: -18, threshold: -12, ratio: 2, attack: 0.02, release: 0.2 };
  compress(eq(calm, [['highpass', 34], ['highshelf', 6500, 0.7, 4.5]]), glue);
  compress(eq(fever, [['highpass', 34], ['peak', 320, 0.7, 1.5], ['highshelf', 7000, 0.7, 3]]), glue);
  return { song: s, layers: [calm, fever] };
}
