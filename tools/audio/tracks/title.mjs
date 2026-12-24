// "Yoimiya" - title, menu and result: the evening before the festival. 90 bpm, 24 bars (64 s),
// F major pentatonic, koto and one flute, drums far away. Written for this project; one layer.
import { compress, eq, line, room, rootAbove, Song, voicing, widen } from '../engine.mjs';

export const info = { bpm: 90, bars: 24, beatsPerBar: 4 };

const CH = { F: [5, 9, 0], C: [0, 4, 7], Dm: [2, 5, 9], Am: [9, 0, 4], Bb: [10, 2, 5], Gm: [7, 10, 2] };
const CHORDS = [
  'F', 'C', 'Dm', 'Am', 'Bb', 'F', 'Gm', 'C',
  'Dm', 'Am', 'Bb', 'F', 'Gm', 'Dm', 'Bb', 'C',
  'F', 'C', 'Dm', 'Am', 'Bb', 'C', 'F', 'F',
];
const MELODY = `
 a5:6^c6 c6:2 a5:4 g5:4 | g5:4 e5:4 c5:8 | f5:6 g5:2 a5:4 c6:4 | a5:12^c6 r:4 |
 d6:6 c6:2 bb5:4 a5:4 | c6:8 a5:4 f5:4 | g5:4 a5:4 bb5:4 d6:4 | c6:12^d6 r:4 |
 d6:4 f6:4 d6:4 a5:4 | c6:8 a5:8 | bb5:4 d6:4 c6:4 bb5:4 | a5:8 f5:4 r:4 |
 g5:4 bb5:4 d6:6 c6:2 | a5:8 d5:4 f5:4 | bb5:6 a5:2 g5:4 f5:4 | g5:8 c6:4 e6:4 |
 f6:6^g6 e6:2 c6:4 a5:4 | g5:4 a5:4 c6:8 | d6:6 c6:2 a5:4 f5:4 | e5:4 g5:4 a5:8 |
 bb5:4 c6:4 d6:4 f6:4 | e6:6 d6:2 c6:4 g5:4 | a5:6^c6 g5:2 f5:8 | r:16`;
const ANSWERS = [
  [3, 'r:8 c5:2 d5:2 e5:2 a5:2'], [7, 'r:8 g5:2 a5:2 c6:4'], [11, 'r:10 c5:2 f5:2 a5:2'], [15, 'r:4 c5:2 e5:2 r:8'],
  [19, 'r:8 a4:2 c5:2 e5:2 a5:2'], [22, 'r:8 f5:2 a5:2 c6:4'], [23, 'f6:4 c6:2 a5:2 g5:2 f5:2 d5:2 c5:2'],
];

export function render() {
  const s = new Song({ ...info, seed: 90 });
  const chord = (st) => CH[CHORDS[Math.floor(st / 16)]];
  const melody = line(MELODY.trim());
  s.blow('fue', 'fue', melody, { pan: 0.08 });
  const FIG = [[0, 2, 4, 5, 4, 2, 3, 2], [0, 3, 4, 6, 5, 4, 3, 1], [0, 2, 4, 6, 5, 4, 2, 3]];
  for (let st = 0; st < s.steps; st += 2) {
    const v = voicing(chord(st), 48, 7);
    const k = (st / 2) % 8;
    s.pluck('koto', 'koto', v[FIG[Math.floor(st / 128)][k]], st, { len: 9, vel: k === 0 ? 0.95 : k % 2 ? 0.55 : 0.72, pan: -0.32 + 0.07 * k });
  }
  for (const [bar, t] of ANSWERS) for (const n of line(t, bar)) s.pluck('answer', 'koto', n.midi, n.pos, { len: n.len + 7, vel: 0.9, pan: 0.32 });
  for (let bar = 0; bar < s.bars; bar++) {
    const b = bar * 16, r = rootAbove(chord(b), 33);
    s.bass('bass', r, b, 9, { vel: 0.85 });
    s.bass('bass', r + 7 > 48 ? r - 5 : r + 7, b + 10, 5, { vel: 0.6 });
    s.pad('pad', voicing(chord(b), 55, 4), b, 16, { cutoff: 1100, attack: 0.3, release: 0.4 });
  }
  const part = (f) => Array.from({ length: s.bars }, (_, bar) => f(bar, Math.floor(bar / 8), bar % 8));
  s.drums('odaiko', 'odaiko', part((_b, p, i) => (i === 7 ? '6.......5...5.6.' : p === 1 ? '6.........5.....' : '6...............')), { ms: 4 });
  s.drums('kane', 'kane', part((_b, p, i) => (p === 0 && i < 4 ? '................' : i % 2 ? '........4.....3.' : '........5.......')), { tune: 5, pan: -0.4, ms: 4 });
  s.drums('shime', 'shime', part((_b, p, i) => (p === 0 ? '................' : i === 7 ? '3...3...3.3.4.45' : '....3.......3.2.')), { tune: 7, pan: 0.25, spread: 0.1 });
  eq(s.bus('fue'), [['highpass', 380], ['peak', 3200, 0.9, 1], ['highshelf', 9000, 0.7, 1]]);
  eq(s.bus('koto'), [['highpass', 120], ['highshelf', 5000, 0.7, 3]]);
  eq(s.bus('answer'), [['highpass', 180], ['highshelf', 5000, 0.7, 3]]);
  eq(s.bus('kane'), [['highpass', 900]]);
  eq(s.bus('shime'), [['highpass', 260]]);
  eq(s.bus('pad'), [['highpass', 180]]);
  for (const b of ['koto', 'answer', 'pad']) widen(s.bus(b), 1.6);
  const calm = s.mix({
    fue: { lu: -1, verb: 0.42, auto: [-1, 0, 0] },
    koto: { lu: -3, verb: 0.36, auto: [0, 0, 1] },
    answer: { lu: -5, verb: 0.42 },
    pad: { lu: -11, verb: 0.3, auto: [-3, 0, 1] },
    bass: { lu: -8, verb: 0.03, auto: [-2, 0, 0] },
    odaiko: { lu: -11, verb: 0.35 },
    kane: { lu: -19, verb: 0.4 },
    shime: { lu: -19, verb: 0.35, auto: [-40, 0, 0] },
  }, { room: room({ seconds: 1.6, bright: 6500, pre: 0.02, early: 0.6 }) });
  compress(eq(calm, [['highpass', 34], ['highshelf', 6500, 0.7, 4]]), { level: -18, threshold: -12, ratio: 1.8, attack: 0.02, release: 0.25 });
  return { song: s, layers: [calm] };
}
