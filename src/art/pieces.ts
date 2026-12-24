/**
 * pieces: what stands on the board of the night stages, painted once in the materials of the cast:
 * fat plum outline, one white gloss, a face. No colour of their own that could be a fifth friend:
 * cream, gold and plum; what belongs to a friend wears that friend's colour AND its face.
 * One unit is one px of the world, (0,0) the middle of the piece in the rules.
 */
import { Atlas, measure } from './atlas';
import type { PieceKind } from '../sim/rules';
import { CAST } from './cast';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const BOX = { x: -66, y: -74, w: 132, h: 132 };
const LINE = '#3a1238', INK = '#2b0d28', CREAM = '#fff6dc', GOLD = '#ffcf3d', PLUM = '#5b2a7a';
const ell = (g: Ctx, x: number, y: number, rx: number, ry = rx, rot = 0): void => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); };
/** Outline outside, filling inside. */
const ink = (g: Ctx, fill: string | CanvasGradient, w = 3, line = LINE): void => { g.lineJoin = 'round'; g.strokeStyle = line; g.lineWidth = w * 2; g.stroke(); g.fillStyle = fill; g.fill(); };
const rad = (g: Ctx, x: number, y: number, r: number, ...stops: string[]): CanvasGradient => { const q = g.createRadialGradient(x, y, 1, x, y, r); stops.forEach((s, i) => q.addColorStop(i / (stops.length - 1), s)); return q; };
const gloss = (g: Ctx, x: number, y: number, rx: number, ry: number): void => { ell(g, x, y, rx, ry, -0.55); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); };
type Look = 'calm' | 'happy' | 'scared' | 'shut' | 'cross' | 'shy';
/** Two eyes and a mouth, `d` apart. */
function face(g: Ctx, y: number, d: number, k: number, look: Look): void {
  g.strokeStyle = g.fillStyle = INK;
  g.lineCap = 'round'; g.lineWidth = 2.4 * k;
  for (const s of [-1, 1]) {
    if (look === 'happy' || look === 'shut') { g.beginPath(); g.arc(s * d, y + (look === 'happy' ? 1.5 : -1.5) * k, 3.4 * k, look === 'happy' ? Math.PI : 0, look === 'happy' ? TAU : Math.PI); g.stroke(); continue; }
    ell(g, s * d, y, (look === 'scared' ? 4.4 : 3) * k, (look === 'scared' ? 5 : 3.7) * k); if (look === 'scared') { g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.6 * k; g.stroke(); g.fillStyle = INK; ell(g, s * d, y, 1.8 * k); }
    g.fill();
    g.fillStyle = '#fff'; ell(g, s * d + 1 * k, y - 1.4 * k, 1.1 * k); g.fill(); g.fillStyle = INK;
    if (look === 'cross') { g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(s * (d + 5 * k), y - 8 * k); g.lineTo(s * (d - 3 * k), y - 5 * k); g.stroke(); }
  }
  g.lineWidth = 2.2 * k; g.beginPath();
  if (look === 'scared') { g.moveTo(-4 * k, y + 9 * k); g.quadraticCurveTo(-2 * k, y + 6.5 * k, 0, y + 9 * k); g.quadraticCurveTo(2 * k, y + 11 * k, 4 * k, y + 9 * k); g.stroke(); }
  else if (look === 'happy') { g.arc(0, y + 5 * k, 5 * k, 0, Math.PI); g.closePath(); g.fillStyle = '#c2305a'; g.fill(); g.stroke(); }
  else if (look === 'cross') { g.arc(0, y + 12 * k, 5 * k, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  else { g.arc(0, y + 5 * k, 3.6 * k, 0.3, Math.PI - 0.3); g.stroke(); }
  if (look !== 'cross') for (const s of [-1, 1]) { ell(g, s * (d + 6 * k), y + 6 * k, 3.6 * k, 2.3 * k); g.fillStyle = `rgba(255,110,150,${look === 'shy' ? 0.85 : 0.5})`; g.fill(); }
}

/** A water balloon on its string: cream with a swirl of gold. */
function balloon(g: Ctx, scared: boolean): void {
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -19); g.quadraticCurveTo(9, -28, 2, -38); g.strokeStyle = LINE; g.lineWidth = 5; g.stroke(); g.strokeStyle = CREAM; g.lineWidth = 2; g.stroke();
  ell(g, 2, -42, 5); g.strokeStyle = LINE; g.lineWidth = 6; g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2.6; g.stroke();
  g.beginPath(); g.moveTo(-5, -23); g.lineTo(5, -23); g.lineTo(2, -16); g.lineTo(-2, -16); g.closePath(); ink(g, GOLD, 2.4);
  ell(g, 0, 0, 19, 19.5); ink(g, rad(g, -6, -8, 30, '#fff', CREAM, '#ffdf9a', '#e9b45f'));
  g.save(); ell(g, 0, 0, 19, 19.5); g.clip();
  g.strokeStyle = GOLD; g.lineWidth = 4.5; g.beginPath(); g.moveTo(-21, -7); g.bezierCurveTo(-8, -18, 8, -3, 21, -12); g.stroke();
  g.strokeStyle = '#c79bff'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-21, 13); g.bezierCurveTo(-6, 20, 8, 10, 21, 15); g.stroke();
  g.restore();
  face(g, 1, 7, 0.95, scared ? 'scared' : 'calm');
  gloss(g, -9, -11, 5, 3);
}

/** A festival drum seen from the skin. */
function drum(g: Ctx, hit: boolean): void {
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 9, 18); g.lineTo(s * 21, 31); g.strokeStyle = LINE; g.lineWidth = 9; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#b9743a'; g.lineWidth = 4.5; g.stroke(); }
  ell(g, 0, 0, 25); ink(g, rad(g, -6, -8, 36, '#f0b064', '#c47a38', '#8a4a20'));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ell(g, Math.cos(a) * 21.4, Math.sin(a) * 21.4, 2); g.fillStyle = GOLD; g.fill(); }
  ell(g, 0, 0, 18); ink(g, rad(g, -4, -6, 26, '#fffdf2', '#fff0cf', '#f0cf94'), 1.4, '#7a3f1c');
  // three commas behind the face
  g.fillStyle = 'rgba(255,190,50,.55)';
  for (let i = 0; i < 3; i++) { g.save(); g.rotate((i / 3) * TAU); ell(g, 0, -10, 4.4); g.fill(); g.beginPath(); g.moveTo(-4, -11); g.quadraticCurveTo(-13, -5, -9, 4); g.quadraticCurveTo(-8, -4, 2, -7); g.fill(); g.restore(); }
  face(g, -1, 6.5, 0.95, hit ? 'happy' : 'calm');
  gloss(g, -15, -15, 4.5, 2.6);
}

/** One post of the gate, foot at (0,0): plum wood, a gold cap and a small lantern. */
function post(g: Ctx): void {
  ell(g, 0, 1, 8, 4); ink(g, '#7d6aa8', 2.4);
  g.beginPath(); g.roundRect(-4, -46, 8, 47, 3); ink(g, PLUM, 2.6);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-2.4, -42, 2, 38);
  g.beginPath(); g.roundRect(-6, -7, 12, 6, 2); ink(g, GOLD, 1.6);
}
/** The small lanterns on the gate, tinted; colour -1 = everybody may pass. */
function tag(g: Ctx, c: number): void {
  g.fillStyle = INK; g.fillRect(-4.5, -10.5, 9, 3); g.fillRect(-4.5, 7.5, 9, 3);
  ell(g, 0, 0, 8.5, 8); ink(g, c < 0 ? rad(g, -2, -2, 11, '#fffbe0', GOLD, '#e89a1c') : rad(g, -2, -2, 12, '#fff', CAST[c]!.b, CAST[c]!.c), 2.2);
}

const cushion = (g: Ctx): void => {
  g.beginPath(); g.moveTo(-30, -8); g.quadraticCurveTo(0, -14, 30, -8); g.quadraticCurveTo(37, 3, 30, 12); g.quadraticCurveTo(0, 18, -30, 12); g.quadraticCurveTo(-37, 3, -30, -8); ink(g, rad(g, -8, -4, 40, '#fff3b0', GOLD, '#e39a22'));
  g.strokeStyle = 'rgba(140,70,10,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-24, 9); g.quadraticCurveTo(0, 14, 24, 9); g.stroke();
  for (const s of [-1, 1]) { ell(g, s * 33, 9, 4); ink(g, CREAM, 2); }
};
const nightcap = (g: Ctx): void => {
  g.beginPath(); g.moveTo(-15, 3); g.bezierCurveTo(-14, -18, 6, -26, 26, -12); g.bezierCurveTo(16, -14, 14, -4, 15, 3); g.closePath(); ink(g, rad(g, -4, -10, 28, '#c9b2ff', '#9a7bea', '#6a49bd'));
  g.fillStyle = 'rgba(255,240,160,.9)'; for (const [x, y] of [[-5, -7], [5, -13], [8, -4]] as const) { ell(g, x, y, 1.9); g.fill(); }
  g.beginPath(); g.roundRect(-18, 0, 36, 8, 4); ink(g, CREAM, 2.4);
  ell(g, 27, -9, 5.5); ink(g, CREAM, 2.4);
};
const zzz = (g: Ctx): void => {
  g.lineCap = g.lineJoin = 'round';
  for (const [w, c] of [[6, LINE], [2.8, '#fff']] as const) for (const [x, y, k] of [[-10, 8, 7], [0, -3, 9], [13, -17, 12]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - k / 2, y - k / 2); g.lineTo(x + k / 2, y - k / 2); g.lineTo(x - k / 2, y + k / 2); g.lineTo(x + k / 2, y + k / 2); g.stroke(); }
};

/** A paper lantern on a stand that waits for its colour; the friend's face goes on it. */
function lantern(g: Ctx, c: number, lit: boolean): void {
  const P = CAST[c]!;
  g.fillStyle = INK; g.beginPath(); g.roundRect(-9, -25, 18, 6, 2.5); g.fill(); g.beginPath(); g.roundRect(-9, 18, 18, 6, 2.5); g.fill();
  g.beginPath(); g.arc(0, -27, 5, Math.PI, TAU); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
  ell(g, 0, 0, 19.5, 20); ink(g, lit ? rad(g, -3, -3, 26, '#fffef0', P.a, P.b) : rad(g, -3, -3, 30, P.a, P.b, P.c));
  g.save(); ell(g, 0, 0, 19.5, 20); g.clip();
  g.strokeStyle = lit ? 'rgba(120,40,40,.25)' : 'rgba(20,4,40,.4)'; g.lineWidth = 1.8;
  for (const y of [-14, -7, 7, 14]) { g.beginPath(); g.moveTo(-22, y); g.quadraticCurveTo(0, y + 4, 22, y); g.stroke(); }
  if (!lit) { g.fillStyle = 'rgba(30,10,60,.34)'; g.fillRect(-22, -22, 44, 44); }
  g.restore();
  ell(g, 0, 0, 12.5); g.fillStyle = lit ? 'rgba(255,255,240,.85)' : 'rgba(255,250,235,.72)'; g.fill();
  gloss(g, -11, -12, 4, 2.4);
}

/** The portable shrine: gold roof, plum box, two poles. */
function mikoshi(g: Ctx): void {
  g.lineCap = 'round';
  for (const [w, c] of [[11, LINE], [6, '#c98544']] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-43, 21); g.lineTo(43, 21); g.stroke(); }
  g.fillStyle = '#fff8e8'; for (const s of [-1, 1]) for (const x of [33, 38]) g.fillRect(s * x - 1.4, 17.5, 2.8, 7);
  g.beginPath(); g.roundRect(-23, -8, 46, 30, 5); ink(g, rad(g, -8, 0, 40, '#9a62c4', '#6d3a92', '#47206a'));
  for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 19 - 3, -8, 6, 30, 2); g.fillStyle = GOLD; g.fill(); }
  g.beginPath(); g.roundRect(-13, -5, 26, 23, 5); ink(g, rad(g, 0, 4, 20, '#fffbe2', '#ffe9ae', '#ffcf70'), 1.8);
  face(g, 5, 6, 0.85, 'happy');
  // the roof with its curled ends
  g.beginPath(); g.moveTo(-36, -8); g.quadraticCurveTo(-39, -15, -31, -15); g.quadraticCurveTo(-13, -18, -7, -34); g.lineTo(7, -34); g.quadraticCurveTo(13, -18, 31, -15); g.quadraticCurveTo(39, -15, 36, -8); g.quadraticCurveTo(0, -14, -36, -8); g.closePath();
  ink(g, rad(g, -6, -28, 44, '#fff8c0', GOLD, '#e08e14'));
  g.strokeStyle = 'rgba(150,80,0,.4)'; g.lineWidth = 2; g.beginPath(); for (const x of [-16, 0, 16]) { g.moveTo(x * 0.35, -32); g.quadraticCurveTo(x * 0.7, -20, x * 1.15, -12.5); } g.stroke();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 33, -8); g.lineTo(s * 33, 2); g.strokeStyle = LINE; g.lineWidth = 3.4; g.stroke(); ell(g, s * 33, 5, 3.6); ink(g, GOLD, 1.6); }
  gloss(g, -13, -21, 5, 2.4);
}
const bird = (g: Ctx): void => {
  g.beginPath(); g.moveTo(-7, 1); g.quadraticCurveTo(-18, -2, -17, -12); g.quadraticCurveTo(-11, -6, -5, -7); g.closePath(); ink(g, '#fff0a0', 2);
  ell(g, 0, 0, 8, 7.4); ink(g, rad(g, -2, -3, 13, '#fffde0', GOLD, '#e89a1c'), 2.2);
  g.beginPath(); g.moveTo(7, -2); g.lineTo(13, 0.5); g.lineTo(6.5, 3); g.closePath(); ink(g, '#ff9d2e', 1.4);
  g.fillStyle = INK; ell(g, 3, -1.6, 1.7); g.fill();
};
/** The house the shrine is carried to: a small gold gate. */
const home = (g: Ctx): void => {
  for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 20 - 4, -22, 8, 46, 3); ink(g, rad(g, s * 20 - 2, -8, 34, '#fff2b0', GOLD, '#dc8f18')); }
  g.beginPath(); g.moveTo(-34, -30); g.quadraticCurveTo(0, -22, 34, -30); g.lineTo(31, -20); g.quadraticCurveTo(0, -13, -31, -20); g.closePath(); ink(g, rad(g, -6, -28, 44, '#fff8c0', GOLD, '#e08e14'));
  g.beginPath(); g.roundRect(-25, -11, 50, 6, 2.5); ink(g, PLUM, 2);
  g.beginPath(); g.roundRect(-6, -21, 12, 13, 2); ink(g, CREAM, 1.8);
};

// ------------------------------------------------------------ the three bosses, r 42
/** A tumbler in plum and gold. The round window on its belly shows whom it is afraid of. */
function daruma(g: Ctx, win: boolean): void {
  g.beginPath(); g.moveTo(0, -43); g.bezierCurveTo(33, -43, 44, -14, 42, 8); g.bezierCurveTo(40, 33, 22, 42, 0, 42); g.bezierCurveTo(-22, 42, -40, 33, -42, 8); g.bezierCurveTo(-44, -14, -33, -43, 0, -43); g.closePath();
  ink(g, rad(g, -14, -20, 74, '#b27be0', '#7c45ab', '#4a2272'), 3.6);
  g.strokeStyle = GOLD; g.lineWidth = 3.4; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 37, 6); g.quadraticCurveTo(s * 33, 26, s * 20, 34); g.stroke(); g.beginPath(); g.arc(s * 33, 5, 4, 0, TAU); g.stroke(); }
  // the face
  g.beginPath(); g.moveTo(0, -33); g.bezierCurveTo(16, -40, 32, -28, 30, -13); g.bezierCurveTo(28, 1, 13, 3, 0, 3); g.bezierCurveTo(-13, 3, -28, 1, -30, -13); g.bezierCurveTo(-32, -28, -16, -40, 0, -33); g.closePath(); ink(g, rad(g, -5, -20, 40, '#fffdf4', '#ffecd0', '#f3c99a'), 2);
  g.strokeStyle = INK; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 5, -27); g.quadraticCurveTo(s * 16, -37, s * 26, -25); g.stroke(); }
  if (win) { g.lineWidth = 3; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 13, -13, 6, Math.PI, TAU); g.stroke(); } } else for (const s of [-1, 1]) { ell(g, s * 13, -16, 8.6, 8.8); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.6; g.stroke(); }
  g.lineWidth = 2.8; g.beginPath(); if (win) g.arc(0, -7, 6, 0.1, Math.PI - 0.1); else { g.moveTo(-7, -3); g.quadraticCurveTo(0, -8, 7, -3); } g.stroke();
  g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 11, -4); g.quadraticCurveTo(s * 18, -5, s * 23, -1); g.moveTo(s * 11, -1); g.quadraticCurveTo(s * 16, 0, s * 20, 2); g.stroke(); }
  ell(g, 0, 22, 16.5); ink(g, CREAM, 2.6, GOLD);
  gloss(g, -23, -32, 7, 3.6);
}
/** A torn lantern with one eye and a long tongue. */
function ghost(g: Ctx, look: 'calm' | 'nya' | 'shy'): void {
  g.beginPath(); g.roundRect(-17, -45, 34, 9, 4); ink(g, '#4a3560', 2.4);
  g.beginPath(); g.moveTo(-20, -36); g.bezierCurveTo(-46, -26, -45, 24, -24, 35); g.lineTo(-15, 30); g.lineTo(-7, 38); g.lineTo(2, 30); g.lineTo(11, 38); g.lineTo(18, 31); g.lineTo(26, 34); g.bezierCurveTo(45, 22, 46, -26, 20, -36); g.closePath();
  ink(g, rad(g, -10, -10, 62, '#fffdf0', '#f6e6c4', '#d8b483', '#a9814f'), 3.4);
  g.strokeStyle = 'rgba(110,60,40,.35)'; g.lineWidth = 2.2; for (const y of [-26, -13, 13, 25]) { g.beginPath(); g.moveTo(-37, y); g.quadraticCurveTo(0, y + 7, 37, y); g.stroke(); }
  // a patch
  g.save(); g.translate(26, -22); g.rotate(0.5); g.beginPath(); g.roundRect(-7, -6, 14, 12, 2); ink(g, '#c9b2ff', 1.6); g.restore();
  g.strokeStyle = INK;
  if (look === 'shy') { g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(0, -8, 12, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); for (const s of [-1, 1]) { ell(g, s * 22, 6, 7, 4.5); g.fillStyle = 'rgba(255,110,150,.8)'; g.fill(); } } else {
    ell(g, 0, -10, 16, 15); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3.4; g.stroke();
    ell(g, 0, -8, 8.5); g.fillStyle = '#8a5cff'; g.fill(); ell(g, 0, -8, 4.6); g.fillStyle = INK; g.fill(); ell(g, 3, -12, 3); g.fillStyle = '#fff'; g.fill();
    if (look === 'nya') { g.lineWidth = 4.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-17, -24); g.lineTo(15, -20); g.stroke(); }
  }
  g.beginPath(); g.moveTo(-16, 12); g.quadraticCurveTo(0, 20, 16, 12); g.quadraticCurveTo(12, 27, 0, 27); g.quadraticCurveTo(-12, 27, -16, 12); g.closePath(); g.fillStyle = '#5a1840'; g.fill(); g.lineWidth = 2.6; g.stroke();
  const l = look === 'nya' ? 24 : 9;
  g.beginPath(); g.moveTo(-6, 20); g.lineTo(-7, 23 + l); g.quadraticCurveTo(0, 32 + l, 7, 23 + l); g.lineTo(6, 20); g.closePath(); ink(g, '#ff9ec4', 2.2); g.strokeStyle = 'rgba(160,40,90,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 21); g.lineTo(0, 24 + l * 0.8); g.stroke();
  gloss(g, -26, -20, 6, 3.4);
}
/** Grandpa thunder: a fluffy cloud in front of his ring of drums. */
function thunder(g: Ctx, win: boolean): void {
  g.beginPath(); g.arc(0, -6, 38, Math.PI * 0.95, Math.PI * 2.05); g.strokeStyle = LINE; g.lineWidth = 9; g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 4; g.stroke();
  for (let i = 0; i < 5; i++) { const a = Math.PI * (1.02 + i * 0.24), x = Math.cos(a) * 38, y = -6 + Math.sin(a) * 38; ell(g, x, y, 8.5); ink(g, '#b9743a', 2.4); ell(g, x, y, 5.4); g.fillStyle = CREAM; g.fill(); ell(g, x, y, 1.9); g.fillStyle = GOLD; g.fill(); }
  const puffs = [[-26, 6, 15], [26, 6, 15], [-17, -13, 15], [17, -13, 15], [0, -19, 15], [-16, 24, 15], [16, 24, 15], [0, 28, 14], [0, 4, 24]] as const;
  g.strokeStyle = LINE; g.lineWidth = 7; for (const [x, y, r] of puffs) { ell(g, x, y, r); g.stroke(); }
  g.beginPath(); for (const [x, y, r] of puffs) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fillStyle = rad(g, -12, -18, 62, '#ffffff', '#ece2ff', '#b9a2ee', '#8a6fd0'); g.fill();
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 7, -29); g.lineTo(s * 13, -45); g.lineTo(s * 19, -26); g.closePath(); ink(g, rad(g, s * 12, -38, 18, '#fffbd0', GOLD, '#e39a22'), 2.4); }
  ell(g, 0, 0, 20, 17); g.fillStyle = '#ffe8cf'; g.fill(); g.strokeStyle = 'rgba(80,40,110,.5)'; g.lineWidth = 2; g.stroke();
  face(g, -3, 9, 1.15, win ? 'shy' : 'cross');
  g.lineCap = 'round'; for (const [w, c] of [[9, LINE], [5, '#fff']] as const) { g.strokeStyle = c; g.lineWidth = w; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 2, 5); g.quadraticCurveTo(s * 9, 3, s * 15, 9); g.stroke(); } }
  if (win) for (const s of [-1, 1]) { ell(g, s * 7, 27, 7, 5.5, s * 0.5); ink(g, '#ffe8cf', 2.2); } else { ell(g, 0, 28, 2.4); g.fillStyle = 'rgba(80,40,110,.7)'; g.fill(); }
  gloss(g, -22, -18, 6, 3.4);
}

const P: Record<string, (g: Ctx) => void> = {
  balloon: (g) => balloon(g, false), 'balloon-scared': (g) => balloon(g, true),
  drum: (g) => drum(g, false), 'drum-hit': (g) => drum(g, true),
  post, 'tag--1': (g) => tag(g, -1), cushion, nightcap, zzz, mikoshi, bird, home,
  daruma: (g) => daruma(g, false), 'daruma-win': (g) => daruma(g, true),
  ghost: (g) => ghost(g, 'calm'), 'ghost-nya': (g) => ghost(g, 'nya'), 'ghost-win': (g) => ghost(g, 'shy'),
  thunder: (g) => thunder(g, false), 'thunder-win': (g) => thunder(g, true),
};
for (let c = 0; c < 4; c++) { P[`tag-${c}`] = (g) => tag(g, c); P[`lamp-${c}`] = (g) => lantern(g, c, false); P[`lit-${c}`] = (g) => lantern(g, c, true); }
export const PIECE_ART = Object.keys(P);
/** The pictures that these pieces of a board need. */
export function artOf(pieces: readonly { t: PieceKind; c?: number; need?: string }[] = []): string[] {
  const out = new Set<string>(), add = (...k: string[]): void => k.forEach((x) => out.add(x));
  for (const p of pieces) {
    if (p.t === 'balloon') add('balloon', 'balloon-scared');
    else if (p.t === 'drum') add('drum', 'drum-hit');
    else if (p.t === 'gate') add('post', `tag-${p.c ?? -1}`, 'tag--1');
    else if (p.t === 'sleeper') add('cushion', 'nightcap', 'zzz');
    else if (p.t === 'lantern') for (let c = 0; c < 4; c++) add(`lamp-${c}`, `lit-${c}`);
    else if (p.t === 'mikoshi') add('mikoshi', 'bird', 'home');
    else if (p.t === 'boss') { const b = BOSS_ART[(p.need ?? 'colour') as keyof typeof BOSS_ART]; add(b, `${b}-win`, ...(b === 'ghost' ? ['ghost-nya'] : [])); }
  }
  return [...out];
}
/** The picture of each boss, by what it asks for. */
export const BOSS_ART = { colour: 'daruma', bounce: 'ghost', pal: 'thunder' } as const;

/** Room of each picture [x, y, w, h], from `__dbg.boxes()`: measuring it on a phone would read pixels back. */
const BOXES: Record<string, readonly [number, number, number, number]> = {
  'balloon': [-24, -52, 48, 76],
  'balloon-scared': [-24, -52, 48, 76],
  'drum': [-30, -30, 60, 67],
  'drum-hit': [-30, -30, 60, 67],
  'post': [-12, -51, 24, 60],
  'tag--1': [-12, -13, 24, 26],
  'cushion': [-41, -16, 82, 36],
  'nightcap': [-22, -24, 59, 37],
  'zzz': [-18, -28, 42, 45],
  'mikoshi': [-50, -39, 100, 67],
  'bird': [-22, -16, 39, 28],
  'home': [-39, -35, 78, 64],
  'daruma': [-48, -49, 96, 96],
  'daruma-win': [-48, -49, 96, 96],
  'ghost': [-45, -49, 90, 92],
  'ghost-nya': [-45, -49, 90, 105],
  'ghost-win': [-45, -49, 90, 92],
  'thunder': [-51, -57, 102, 104],
  'thunder-win': [-51, -57, 102, 104],
  'tag-0': [-12, -13, 24, 26],
  'lamp-0': [-25, -35, 50, 61],
  'lit-0': [-25, -35, 50, 61],
  'tag-1': [-12, -13, 24, 26],
  'lamp-1': [-25, -35, 50, 61],
  'lit-1': [-25, -35, 50, 61],
  'tag-2': [-12, -13, 24, 26],
  'lamp-2': [-25, -35, 50, 61],
  'lit-2': [-25, -35, 50, 61],
  'tag-3': [-12, -13, 24, 26],
  'lamp-3': [-25, -35, 50, 61],
  'lit-3': [-25, -35, 50, 61],
};
const ROOMS = Object.fromEntries(Object.entries(BOXES).map(([k, [x, y, w, h]]) => [k, { x, y, w, h }]));

export class Pieces {
  readonly atlas = new Atlas('pieces', 1024);
  private readonly scale: number;
  constructor(scale: number) {
    this.scale = Math.min(2.6, scale * 1.12);
  }
  /** Pictures still to be painted for the stage that begins. */
  private todo: string[] = [];
  /** Only these from now on; the pictures of the last stage are thrown away. */
  only(list: string[]): void {
    if (this.atlas.keys().length) this.atlas.clear();
    this.todo = [...list];
  }
  /** Paint `n` of them, and show a corner of the sheet so that the work is done now. */
  work(ctx: Ctx, n: number): void {
    if (!this.todo.length) return;
    for (const k of this.todo.splice(0, n)) this.atlas.get(k, this.scale, ROOMS[k] ?? BOX, P[k]!, k in ROOMS);
    for (const c of this.atlas.fresh()) ctx.drawImage(c, 0, 0, 2, 2, 0, 0, 2, 2);
  }
  /** The room of every picture, as BOXES has it: ask again when one is changed. */
  measure(): Record<string, number[]> {
    const up = (v: number): number => Math.ceil(v);
    return Object.fromEntries(PIECE_ART.map((k) => { const b = measure(P[k]!, BOX), x = -up(-b.x), y = -up(-b.y); return [k, [x, y, up(b.x + b.w) - x, up(b.y + b.h) - y]]; }));
  }
  /** `k`: size, 1 = as large as the rules have it. */
  draw(ctx: Ctx, what: string, x: number, y: number, k = 1, rot = 0, sx = 1, sy = 1): void {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(k * sx, k * sy);
    this.atlas.draw(ctx, what, this.scale, ROOMS[what] ?? BOX, P[what]!, what in ROOMS);
    ctx.restore();
  }
}
