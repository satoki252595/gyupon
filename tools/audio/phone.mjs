// Loudness of the music layers as they are, and as a phone's speaker gives them (mono, high-pass
// at 250 Hz). The fever layer must not be the quieter one there.
//   node tools/audio/phone.mjs
import fs from 'node:fs';
import path from 'node:path';
import { decode, loudness, ROOT, SR } from './lib.mjs';

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/audio/manifest.json'), 'utf8'));
/** Second-order Butterworth high-pass. */
function highpass(x, f) {
  const w = (2 * Math.PI * f) / SR, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
  const b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
for (const [id, t] of Object.entries(manifest.tracks)) for (const l of t.layers) {
  const pcm = decode(path.join(ROOT, 'public/audio', l.file)).map((x) => x.subarray(Math.round(t.loopStart * SR), Math.round(t.loopEnd * SR)));
  const mono = highpass(pcm[0].map((v, i) => (v + pcm[1][i]) / 2), 250);
  console.log(`${l.file.padEnd(20)} full ${loudness(pcm).I.toFixed(1)} LUFS   phone ${loudness([mono]).I.toFixed(1)} LUFS`);
}
