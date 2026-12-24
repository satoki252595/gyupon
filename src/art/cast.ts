/**
 * cast: four festival creatures, drawn in code (the look of the style frame, ported 1:1; `dizzy`
 * is new). `createCast(scale).draw(ctx, kind, mood, x, y, r, t, options)`.
 */
import { Atlas } from './atlas';
import { Wardrobe } from './wear';

export type Mood = 'idle' | 'blink' | 'wow' | 'squish' | 'lean' | 'fly' | 'angry' | 'dizzy';
type Ctx = CanvasRenderingContext2D;
type Path = (g: Ctx) => void;
interface Look { key: string; name: string; a: string; b: string; c: string; line: string; glow: string }
interface Face { ex: number; ey: number; er: number; my: number; bx?: number; by?: number; mw?: number }
interface Part { name: string; px: number; py: number; draw: Path }
interface Species { face: Face; parts: Part[]; front: Part[]; body: Path }
// Design units: body centre (0,0), body half-width about 32. r (CSS px) maps to 32 units.
const TAU = Math.PI * 2;

export const CAST: Look[] = [
  { key: 'kintoto', name: 'きんとと', a: '#ffb08a', b: '#ff5340', c: '#d4202f', line: '#5a0f2c', glow: '#ff6a4d' },
  { key: 'pikari',  name: 'ぴかり',   a: '#fff9c8', b: '#ffc52e', c: '#f08a00', line: '#5a2a0a', glow: '#ffc93d' },
  { key: 'moko',    name: 'もこ',     a: '#ffffff', b: '#8fe3ff', c: '#3fb2f0', line: '#173f73', glow: '#6fd6ff' },
  { key: 'pyoko',   name: 'ぴょこ',   a: '#dcff9a', b: '#5fd650', c: '#219a4c', line: '#0d432c', glow: '#86f06a' },
];
export const MOODS: Mood[] = ['idle', 'blink', 'wow', 'squish', 'lean', 'fly', 'angry', 'dizzy'];

const BOX = { x: -72, y: -78, w: 144, h: 144 };          // every part fits in here, in design units
const INK = '#35122f';

// ------------------------------------------------------------ small path helpers
const ell = (g: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); };
function fs(g: Ctx, fill: string | CanvasGradient, line?: string, w = 3.4): void {
  if (line) { g.strokeStyle = line; g.lineWidth = w * 2; g.lineJoin = 'round'; g.stroke(); }
  g.fillStyle = fill; g.fill();
}
function rad(g: Ctx, x: number, y: number, r0: number, r1: number, stops: string[]): CanvasGradient {
  const gr = g.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
  return gr;
}
function lin(g: Ctx, x0: number, y0: number, x1: number, y1: number, stops: string[]): CanvasGradient {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
  return gr;
}
// shade a closed body: lower shadow, moon rim on the left, lantern rim on the right
function shade(g: Ctx, path: Path, shadow = 'rgba(90,10,60,.22)') {
  g.save(); path(g); g.clip();
  g.fillStyle = shadow;
  g.beginPath(); g.rect(-70, -70, 140, 140); g.ellipse(-4, -12, 40, 39, 0, 0, TAU, true); g.fill('evenodd');
  g.lineWidth = 5; g.lineCap = 'round';
  g.strokeStyle = 'rgba(170,220,255,.75)'; g.beginPath(); g.arc(1, 1, 30, 2.5, 3.55); g.stroke();
  g.strokeStyle = 'rgba(255,224,150,.85)'; g.beginPath(); g.arc(-1, -1, 30, -0.25, 0.85); g.stroke();
  g.restore();
}
const gloss = (g: Ctx, x: number, y: number, rx: number, ry: number, a = 0.85): void => { ell(g, x, y, rx, ry, -0.55); g.fillStyle = `rgba(255,255,255,${a})`; g.fill(); };

// ------------------------------------------------------------ faces
// f: eye x offset, eye y, eye radius, mouth y
function face(g: Ctx, mood: Mood, f: Face, sp: number): void {
  const { ex, ey, er, my } = f;
  g.lineCap = g.lineJoin = 'round';
  // blush first so eyes sit on top
  const bx = f.bx ?? ex + 8, by = f.by ?? ey + 10;
  g.fillStyle = mood === 'angry' ? 'rgba(235,30,60,.45)' : 'rgba(255,80,130,.5)';
  for (const s of [-1, 1]) { ell(g, s * bx, by, mood === 'squish' || mood === 'fly' ? 7.5 : 6, 3.8); g.fill(); }
  g.strokeStyle = g.fillStyle = INK;
  const bigEye = (x: number, r: number, star: boolean): void => {
    ell(g, x, ey, r * 0.9, r * 1.08); g.fillStyle = INK; g.fill();
    g.fillStyle = rad(g, x, ey + r * 0.7, 0, r, [CAST[sp]!.b + 'cc', CAST[sp]!.b + '00']);
    ell(g, x, ey, r * 0.9, r * 1.08); g.fill();
    g.fillStyle = '#fff';
    if (star) sparkle(g, x + r * 0.2, ey - r * 0.25, r * 0.75);
    else { ell(g, x + r * 0.3, ey - r * 0.38, r * 0.38, r * 0.42); g.fill(); }
    ell(g, x - r * 0.33, ey + r * 0.45, r * 0.18, r * 0.18); g.fill();
    g.fillStyle = INK;
  };
  for (const s of [-1, 1]) {
    const x = s * ex;
    g.strokeStyle = INK; g.lineWidth = 3.4;
    if (mood === 'idle') bigEye(x, er, false);
    else if (mood === 'wow') bigEye(x, er * 1.22, true);
    else if (mood === 'blink') { g.beginPath(); g.arc(x, ey - er * 0.5, er * 0.9, 0.5, Math.PI - 0.5); g.stroke(); }
    else if (mood === 'squish') { g.lineWidth = 3.8; g.beginPath(); g.moveTo(x + s * er * 0.8, ey - er * 0.75); g.lineTo(x - s * er * 0.55, ey); g.lineTo(x + s * er * 0.8, ey + er * 0.75); g.stroke(); }
    else if (mood === 'fly') { g.lineWidth = 3.8; g.beginPath(); g.arc(x, ey + er * 0.45, er * 0.85, Math.PI + 0.35, TAU - 0.35); g.stroke(); }
    else if (mood === 'lean') { bigEye(x + 1.6, er * 0.9, false); g.lineWidth = 3.4; g.beginPath(); g.moveTo(x - er * 0.9, ey - er * 1.5 - s * 1.6); g.lineTo(x + er * 0.9, ey - er * 1.5 + s * 1.6); g.stroke(); }
    else if (mood === 'dizzy') {
      g.lineWidth = 2.6; g.beginPath();
      for (let i = 0; i <= 26; i++) { const a = i * 0.5 * s, q = er * 1.1 * (i / 26); g.lineTo(x + Math.cos(a) * q, ey + Math.sin(a) * q); }
      g.stroke();
    }
    else if (mood === 'angry') {
      ell(g, x, ey + 1, er * 0.62, er * 0.7); g.fill();
      g.fillStyle = '#fff'; ell(g, x + 1.4, ey - 1, 1.5, 1.5); g.fill(); g.fillStyle = INK;
      g.lineWidth = 4; g.beginPath(); g.moveTo(x + s * er, ey - er * 1.45); g.lineTo(x - s * er * 0.8, ey - er * 0.55); g.stroke();
    }
  }
  g.strokeStyle = INK; g.lineWidth = 2.8;
  const open = (w: number, h: number): void => {
    const lip = () => { g.beginPath(); g.moveTo(-w, my - 2); g.quadraticCurveTo(0, my + 1, w, my - 2); g.bezierCurveTo(w * 0.9, my + h, -w * 0.9, my + h, -w, my - 2); g.closePath(); };
    lip(); g.fillStyle = '#7a1534'; g.fill();
    g.save(); g.clip(); g.fillStyle = '#ff7b92'; ell(g, 0, my + h * 0.8, w * 0.75, h * 0.45); g.fill(); g.restore();
    lip(); g.stroke();
  };
  if (mood === 'fly') open(f.mw ?? 10, 14);
  else if (mood === 'wow') { ell(g, 0, my + 2.5, 4.6, 5.8); g.fillStyle = '#7a1534'; g.fill(); g.stroke(); }
  else if (mood === 'squish' || mood === 'dizzy') { g.beginPath(); g.moveTo(-8, my + 2); g.quadraticCurveTo(-5, my - 2, -2.5, my + 1.5); g.quadraticCurveTo(0, my + 5, 2.5, my + 1.5); g.quadraticCurveTo(5, my - 2, 8, my + 2); g.stroke(); }
  else if (mood === 'lean') {                                                  // gritted grin: pushing hard
    g.beginPath(); g.roundRect(-8.5, my - 2.5, 17, 9, 4.5); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.6; g.stroke();
    g.lineWidth = 1.6; g.beginPath(); g.moveTo(-8, my + 2); g.lineTo(8, my + 2); g.moveTo(-2.8, my - 2); g.lineTo(-2.8, my + 6); g.moveTo(2.8, my - 2); g.lineTo(2.8, my + 6); g.stroke();
  }
  else if (mood === 'angry') { g.beginPath(); g.moveTo(-6, my + 4); g.quadraticCurveTo(0, my - 3, 6, my + 4); g.stroke(); }
  else if (sp === 0) { ell(g, 0, my + 1, 3.8, 3.4); g.fillStyle = '#ff9aa8'; g.fill(); g.lineWidth = 2.4; g.stroke(); }  // goldfish pout
  else if (sp === 3) { g.beginPath(); g.moveTo(-11, my - 1.5); g.quadraticCurveTo(0, my + 7, 11, my - 1.5); g.stroke(); }
  else { g.beginPath(); g.arc(-3.2, my - 0.5, 3.2, 0.1, Math.PI - 0.1); g.stroke(); g.beginPath(); g.arc(3.2, my - 0.5, 3.2, 0.1, Math.PI - 0.1); g.stroke(); }
  if (mood === 'squish') { g.fillStyle = '#c9f2ff'; g.strokeStyle = '#2a6da8'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ex + 12, ey - 17); g.quadraticCurveTo(ex + 19, ey - 7, ex + 12, ey - 6); g.quadraticCurveTo(ex + 5, ey - 7, ex + 12, ey - 17); g.fill(); g.stroke(); }
  if (mood === 'angry') {
    g.strokeStyle = '#fff'; g.lineWidth = 6.5; const mark = () => { const x = ex + 11, y = ey - 15; g.beginPath(); for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]) { g.moveTo(x + dx * 7, y + dy * 2); g.quadraticCurveTo(x + dx * 2, y + dy * 2, x + dx * 2, y + dy * 7); } g.stroke(); };
    mark(); g.strokeStyle = '#ff2d55'; g.lineWidth = 3; mark();
  }
}
function sparkle(g: Ctx, x: number, y: number, r: number): void {
  g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
}

// ------------------------------------------------------------ species
// every species: parts { name: {draw, px, py (pivot), front, side} }, body(g), face layout
function finShape(g: Ctx, s: number): void {
  const P = CAST[0]!;
  g.beginPath(); g.moveTo(s * 26, 6);
  g.bezierCurveTo(s * 40, -6, s * 52, 0, s * 48, 8);
  g.quadraticCurveTo(s * 53, 14, s * 45, 17);
  g.quadraticCurveTo(s * 46, 25, s * 25, 17); g.closePath();
  fs(g, lin(g, s * 24, 8, s * 52, 12, [P.b, '#ffd9cc']), P.line, 2.8);
  g.strokeStyle = 'rgba(190,30,50,.45)'; g.lineWidth = 1.8;
  for (const y of [4, 11, 18]) { g.beginPath(); g.moveTo(s * 29, 11); g.lineTo(s * 44, y); g.stroke(); }
}
function tailShape(g: Ctx): void {
  const P = CAST[0]!;
  const path = () => {
    g.beginPath(); g.moveTo(2, -20);
    g.bezierCurveTo(-4, -44, 8, -62, 28, -60);
    g.bezierCurveTo(22, -52, 24, -46, 30, -44);
    g.bezierCurveTo(40, -56, 60, -52, 60, -34);
    g.bezierCurveTo(58, -38, 52, -36, 52, -30);
    g.bezierCurveTo(62, -22, 56, -4, 38, -6);
    g.bezierCurveTo(30, -12, 24, -16, 18, -8);
    g.closePath();
  };
  path(); fs(g, lin(g, 8, -14, 50, -54, [P.c, P.b, '#ffc2ad', '#fff3ee']), P.line, 3);
  g.strokeStyle = 'rgba(255,245,235,.8)'; g.lineWidth = 2; g.lineCap = 'round';
  for (const [x, y, cx, cy] of [[20, -52, 8, -40], [32, -38, 20, -30], [50, -40, 32, -34], [50, -18, 36, -20]] as [number, number, number, number][]) { g.beginPath(); g.moveTo(14, -18); g.quadraticCurveTo(cx, cy, x, y); g.stroke(); }
}
const bodyFish: Path = g => { g.beginPath(); g.moveTo(0, -31); g.bezierCurveTo(22, -31, 34, -15, 34, 5); g.bezierCurveTo(34, 24, 19, 33, 0, 33); g.bezierCurveTo(-19, 33, -34, 24, -34, 5); g.bezierCurveTo(-34, -15, -22, -31, 0, -31); g.closePath(); };

const bodyLantern: Path = g => { g.beginPath(); g.moveTo(-19, -29); g.lineTo(19, -29); g.bezierCurveTo(38, -22, 38, 24, 19, 31); g.lineTo(-19, 31); g.bezierCurveTo(-38, 24, -38, -22, -19, -29); g.closePath(); };

const PUFFS: [number, number, number][] = [[0, -20, 17], [19, -14, 15], [27, 4, 14], [18, 20, 15], [0, 24, 16], [-18, 20, 15], [-27, 4, 14], [-19, -14, 15], [0, 2, 26]];
const bodyCloud: Path = g => { g.beginPath(); for (const [x, y, r] of PUFFS) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } };

const bodyFrog: Path = g => { g.beginPath(); g.moveTo(-31, -10); g.bezierCurveTo(-37, -34, -28, -42, -17, -42); g.bezierCurveTo(-8, -42, -3, -34, -3, -26); g.quadraticCurveTo(0, -24, 3, -26); g.bezierCurveTo(3, -34, 8, -42, 17, -42); g.bezierCurveTo(28, -42, 37, -34, 31, -10); g.bezierCurveTo(42, 4, 40, 31, 0, 31); g.bezierCurveTo(-40, 31, -42, 4, -31, -10); g.closePath(); };

function footFrog(g: Ctx, s: number): void {
  const P = CAST[3]!;
  g.beginPath(); g.moveTo(s * 18, 18); g.bezierCurveTo(s * 34, 10, s * 46, 18, s * 42, 26);
  g.quadraticCurveTo(s * 54, 27, s * 49, 33); g.quadraticCurveTo(s * 50, 40, s * 40, 37); g.quadraticCurveTo(s * 36, 43, s * 29, 36); g.quadraticCurveTo(s * 18, 36, s * 18, 18); g.closePath();
  fs(g, lin(g, 0, 16, 0, 40, [P.b, P.c]), P.line, 3);
}
function stubFoot(g: Ctx, x: number, y: number, fill: string, line: string): void { ell(g, x, y, 8, 6); fs(g, fill, line, 2.8); }
function stickArm(g: Ctx, s: number, P: Look): void {
  g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 30, 10); g.quadraticCurveTo(s * 39, 11, s * 41, 3);
  g.strokeStyle = P.line; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#ff9a3c'; g.lineWidth = 3.6; g.stroke();
  ell(g, s * 41.5, 1, 5.4, 5.4); fs(g, '#ffd86b', P.line, 2.4);
}
function earSheep(g: Ctx, s: number): void {
  const P = CAST[2]!;
  ell(g, s * 36, 13, 11.5, 6.2, s * 0.6); fs(g, '#ffe9d6', P.line, 2.6);
  ell(g, s * 37, 13.6, 7, 3.2, s * 0.6); g.fillStyle = '#ff9fbc'; g.fill();
}
function hornSheep(g: Ctx, s: number): void {           // curls hug the sides, so the top stays free for the candy swirl
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(s * 19, -19); g.bezierCurveTo(s * 40, -29, s * 52, -6, s * 40, 2); g.bezierCurveTo(s * 30, 8, s * 25, -8, s * 36, -9);
  g.strokeStyle = CAST[2]!.line; g.lineWidth = 12.5; g.stroke();
  g.strokeStyle = '#ffc24a'; g.lineWidth = 7; g.stroke();
  g.strokeStyle = '#fff0b0'; g.lineWidth = 2.4; g.setLineDash([3, 6]); g.stroke(); g.setLineDash([]);
}
function swirlSheep(g: Ctx): void {             // tall cotton-candy swirl: the lamb's own silhouette
  const P = CAST[2]!;
  const path = () => {
    g.beginPath(); g.moveTo(-16, -28);
    g.bezierCurveTo(-27, -34, -22, -47, -10, -45); g.bezierCurveTo(-14, -55, -2, -61, 5, -57);
    g.bezierCurveTo(13, -63, 22, -60, 20, -52); g.bezierCurveTo(17, -55, 12, -53, 12, -49);
    g.bezierCurveTo(23, -46, 25, -34, 15, -28); g.closePath();
  };
  path(); fs(g, lin(g, -10, -56, 8, -26, ['#ffffff', '#dff8ff', '#8fe3ff']), P.line, 3.2);
  g.strokeStyle = 'rgba(40,130,210,.5)'; g.lineWidth = 2.2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-15, -36); g.quadraticCurveTo(-2, -31, 9, -40); g.moveTo(-7, -46); g.quadraticCurveTo(2, -42, 10, -49); g.stroke();
}

const SPECIES: Species[] = [
  { // goldfish: round body, big veil tail swept up to one side, two fan fins
    face: { ex: 14.5, ey: -1, er: 8, my: 13, bx: 23, by: 11 },
    parts: [
      { name: 'tail', px: 8, py: -18, draw: tailShape },
    ],
    front: [
      { name: 'finL', px: -27, py: 10, draw: g => finShape(g, -1) },
      { name: 'finR', px: 27, py: 10, draw: g => finShape(g, 1) },
    ],
    body(g) {
      const P = CAST[0]!;
      bodyFish(g); fs(g, rad(g, -10, -14, 3, 56, [P.a, P.b, P.c]), P.line);
      g.save(); bodyFish(g); g.clip();
      ell(g, 0, 31, 26, 19); g.fillStyle = '#fff1dc'; g.fill();                        // cream belly
      g.strokeStyle = 'rgba(240,120,90,.55)'; g.lineWidth = 1.8;
      for (const [x, y] of ([[-8, 19], [8, 19], [0, 25], [-15, 26], [15, 26]] as [number, number][])) { g.beginPath(); g.arc(x, y, 6.5, 0.35, Math.PI - 0.35); g.stroke(); }
      g.fillStyle = '#fff6ea'; g.beginPath(); g.moveTo(-9, -34); g.quadraticCurveTo(-11, -20, -2, -19); g.quadraticCurveTo(3, -16, 9, -24); g.quadraticCurveTo(12, -30, 7, -34); g.fill();  // calico patch
      g.restore();
      shade(g, bodyFish);
      gloss(g, -18, -18, 8, 5); gloss(g, -24, -7, 2.6, 2.6);
    },
  },
  { // paper lantern kid: flat black caps, paper ribs, inner glow, tassel tail
    face: { ex: 12.5, ey: -3, er: 7.5, my: 10, bx: 21, by: 8 },
    parts: [
      { name: 'tassel', px: 0, py: 34, draw: g => {
        g.lineCap = 'round'; g.strokeStyle = CAST[1]!.line; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 34); g.lineTo(0, 46); g.stroke(); g.strokeStyle = '#ffd86b'; g.lineWidth = 2.5; g.stroke();
        g.beginPath(); g.moveTo(-4, 45); g.quadraticCurveTo(-13, 56, -11, 61); g.lineTo(-5, 57); g.lineTo(-1, 62); g.lineTo(3, 57); g.lineTo(9, 61); g.quadraticCurveTo(11, 55, 4, 45); g.closePath(); fs(g, '#ff4560', CAST[1]!.line, 2.4);
        ell(g, 0, 45, 5, 5); fs(g, '#ffd86b', CAST[1]!.line, 2.2);
      } },
      { name: 'footL', px: -13, py: 34, draw: g => stubFoot(g, -18, 38, '#4b2b45', '#240a1e') },
      { name: 'footR', px: 13, py: 34, draw: g => stubFoot(g, 18, 38, '#4b2b45', '#240a1e') },
      { name: 'armL', px: -31, py: 8, draw: g => stickArm(g, -1, CAST[1]!) },
      { name: 'armR', px: 31, py: 8, draw: g => stickArm(g, 1, CAST[1]!) },
    ],
    front: [],
    body(g) {
      const P = CAST[1]!;
      // wire loop handle
      g.beginPath(); g.arc(0, -39, 11, Math.PI * 0.95, Math.PI * 2.05); g.strokeStyle = P.line; g.lineWidth = 8; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#ffd86b'; g.lineWidth = 3.5; g.stroke();
      bodyLantern(g); fs(g, rad(g, -2, 2, 2, 40, [P.a, '#ffe05a', P.b, P.c]), P.line);
      g.save(); bodyLantern(g); g.clip();
      g.strokeStyle = 'rgba(190,90,0,.38)'; g.lineWidth = 2.2;
      for (const y of [-18, -8, 2, 12, 22]) { g.beginPath(); g.moveTo(-36, y - 1); g.quadraticCurveTo(0, y + 6, 36, y - 1); g.stroke(); }
      g.restore();
      shade(g, bodyLantern, 'rgba(180,60,0,.22)');
      for (const [y, h] of [[-37, 11], [28, 10]] as [number, number][]) {
        g.beginPath(); g.roundRect(-21, y, 42, h, 4.5); fs(g, lin(g, -21, 0, 21, 0, ['#5a3a66', '#2b1636', '#4a2a55']), '#1c0820', 2.6);
        g.fillStyle = '#ffcf4d'; g.fillRect(-18, y < 0 ? y + h - 3.4 : y + 1.4, 36, 2.4);
        g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-15, y + 2.6, 10, 2);
      }
      gloss(g, -22, -16, 5, 8, 0.75);
    },
  },
  { // cotton-candy lamb: scalloped cloud outline, golden curl horns, droopy ears
    face: { ex: 11.5, ey: 2, er: 7, my: 14, bx: 18, by: 11.5, mw: 9 },
    parts: [
      { name: 'swirl', px: 0, py: -26, draw: swirlSheep },
      { name: 'footL', px: -11, py: 32, draw: g => stubFoot(g, -13, 39, '#5d5390', '#1d1a45') },
      { name: 'footR', px: 11, py: 32, draw: g => stubFoot(g, 13, 39, '#5d5390', '#1d1a45') },
    ],
    front: [
      { name: 'earL', px: -29, py: 0, draw: g => earSheep(g, -1) },
      { name: 'earR', px: 29, py: 0, draw: g => earSheep(g, 1) },
    ],
    body(g) {
      const P = CAST[2]!;
      g.strokeStyle = P.line; g.lineWidth = 7;
      for (const [x, y, r] of PUFFS) { ell(g, x, y, r, r); g.stroke(); }
      bodyCloud(g); g.fillStyle = rad(g, -10, -16, 4, 58, [P.a, '#c9f3ff', P.b, P.c]); g.fill();
      g.strokeStyle = 'rgba(40,130,210,.45)'; g.lineWidth = 2.2; g.lineCap = 'round';
      for (const [x, y, r, a] of [[19, -10, 8, -0.4], [-20, -9, 8, 3.0], [20, 19, 8, 0.8], [-17, 21, 8, 2.2]] as [number, number, number, number][]) { g.beginPath(); g.arc(x, y, r, a, a + 1.9); g.stroke(); }
      shade(g, bodyCloud, 'rgba(30,70,170,.2)');
      // face patch
      g.beginPath(); g.moveTo(0, -12); g.bezierCurveTo(8, -20, 25, -13, 24, 4); g.bezierCurveTo(23, 20, 11, 25, 0, 25); g.bezierCurveTo(-11, 25, -23, 20, -24, 4); g.bezierCurveTo(-25, -13, -8, -20, 0, -12);
      g.fillStyle = rad(g, -4, -2, 2, 32, ['#fffaf2', '#ffe6cf']); g.fill(); g.strokeStyle = 'rgba(30,80,150,.55)'; g.lineWidth = 2; g.stroke();
      hornSheep(g, -1); hornSheep(g, 1);
      gloss(g, -21, -20, 5, 3.5);
    },
  },
  { // frog with twisted-towel headband: two eye domes, wide low body, splayed feet
    face: { ex: 17, ey: -27, er: 7.8, my: 1, bx: 25, by: -6, mw: 13 },
    parts: [
      { name: 'knot', px: 28, py: -10, draw: g => {
        for (const [ax, ay] of [[54, -24], [55, -4]] as [number, number][]) { g.beginPath(); g.moveTo(30, -13); g.quadraticCurveTo(44, ay - 6, ax, ay - 4); g.lineTo(ax - 3, ay + 6); g.quadraticCurveTo(40, ay + 5, 30, -8); g.closePath(); fs(g, '#fff8ef', '#7a1c33', 2.2); g.fillStyle = '#ff4560'; ell(g, ax - 7, ay + 0.5, 2.6, 2.6); g.fill(); }
      } },
      { name: 'footL', px: -24, py: 24, draw: g => footFrog(g, -1) },
      { name: 'footR', px: 24, py: 24, draw: g => footFrog(g, 1) },
    ],
    front: [],
    body(g) {
      const P = CAST[3]!;
      bodyFrog(g); fs(g, rad(g, -10, -22, 3, 66, [P.a, P.b, P.c]), P.line);
      g.save(); bodyFrog(g); g.clip();
      ell(g, 0, 28, 25, 18); g.fillStyle = '#fbffd6'; g.fill();
      g.restore();
      shade(g, bodyFrog, 'rgba(0,70,60,.22)');
      // headband across the brow, under the eye domes
      g.save(); bodyFrog(g); g.clip();
      g.beginPath(); g.moveTo(-40, -17); g.quadraticCurveTo(0, -9, 40, -17); g.lineTo(40, -7); g.quadraticCurveTo(0, 1, -40, -7); g.closePath(); fs(g, '#fff8ef', '#7a1c33', 1.6);
      g.fillStyle = '#ff4560'; for (const x of [-27, -14, 0, 14, 27]) { ell(g, x, -8 - (x * x) / 180 + (Math.abs(x) < 1 ? 0 : 0), 2.5, 2.5); g.fill(); }
      g.restore();
      ell(g, 30, -10, 6, 7); fs(g, '#fff8ef', '#7a1c33', 2);
      for (const s of [-1, 1]) { ell(g, s * 17, -27, 12.5, 12.5); g.fillStyle = '#fbfff0'; g.fill(); g.strokeStyle = P.line; g.lineWidth = 2; g.stroke(); }
      gloss(g, -26, 4, 4, 6.5, 0.6);
    },
  },
];
// the frog's headband sits lower than its mouth would; move the mouth under it
Object.assign(SPECIES[3]!.face, { my: 8, by: 6, bx: 24 });

// ------------------------------------------------------------ drawing
export interface DrawOptions { sx?: number; sy?: number; rot?: number; phase?: number; alpha?: number; /** Wears its present: `true` its own (or what is lent today), a name just that. */ acc?: boolean | string | null }
export interface Cast {
  draw(ctx: Ctx, sp: number, mood: Mood, x: number, y: number, r: number, t: number, o?: DrawOptions): void;
  prewarm(): void;
  atlases: Atlas[];
  /** What each friend wears, and what all of them wear today. */
  wear: readonly (string | null)[];
  lent: string | null;
  readonly wardrobe: Wardrobe;
}
const NONE: DrawOptions = {};

/** `scale`: device px per unit of the canvas the creatures are drawn on. */
export function createCast(scale: number): Cast {
  const smallK = Math.min(2.2, (20 / 32) * scale * 1.2); // herd sizes
  const bigK = Math.min(5.2, (60 / 32) * scale); // title, finale, result
  const wardrobe = new Wardrobe(scale);
  const small = new Atlas('cast-small');
  const big = new Atlas('cast-big');

  function angleFor(name: string, t: number, mood: Mood, ph: number): number {
    const fast = mood === 'fly' ? 3 : mood === 'wow' || mood === 'angry' ? 2 : mood === 'squish' ? 2.6 : 1;
    const amp = mood === 'fly' ? 1.8 : mood === 'squish' ? 1.3 : 1;
    const s = Math.sin(t * 5.2 * fast + ph);
    const side = name.endsWith('L') ? -1 : 1;
    if (name === 'tail') return s * 0.17 * amp;
    if (name === 'swirl') return Math.sin(t * 3.4 * fast + ph) * 0.13 * amp;
    if (name === 'tassel') return Math.sin(t * 3.3 * fast + ph) * 0.28 * amp;
    if (name === 'knot') return s * 0.2 * amp + (mood === 'fly' ? -0.25 : 0);
    if (name.startsWith('fin')) return side * (s * 0.24 * amp - (mood === 'fly' ? 0.4 : 0));
    if (name.startsWith('arm')) return side * (s * 0.22 - (mood === 'fly' || mood === 'wow' ? 0.55 : mood === 'angry' ? Math.sin(t * 22 + ph) * 0.4 : mood === 'lean' ? 0.25 : -0.12));
    if (name.startsWith('ear')) return side * (s * 0.16 * amp - (mood === 'fly' ? 0.55 : mood === 'wow' ? 0.3 : 0));
    if (name.startsWith('foot')) return side * (mood === 'fly' ? 0.35 + s * 0.2 : s * 0.1);
    return 0;
  }

  // atlas keys are made once: no strings are built while drawing
  const KEYS = SPECIES.map((S, sp) => ({
    body: `${sp}:body`,
    parts: S.parts.map((p) => `${sp}:${p.name}`),
    front: S.front.map((p) => `${sp}:${p.name}`),
    face: Object.fromEntries(MOODS.map((m) => [m, `${sp}:face-${m}`])) as Record<Mood, string>,
  }));
  const FACES = SPECIES.map((S, sp) => Object.fromEntries(MOODS.map((m) => [m, (g: Ctx) => face(g, m, S.face, sp)])) as unknown as Record<Mood, Path>);

  function draw(ctx: Ctx, sp: number, mood: Mood, x: number, y: number, r: number, t: number, o: DrawOptions = NONE): void {
    const S = SPECIES[sp]!;
    const key = KEYS[sp]!;
    const ph = o.phase ?? 0;
    const need = (r * Math.max(o.sx ?? 1, 1) * scale) / 32;
    const A = need > smallK * 1.12 ? big : small;
    const k0 = A === big ? bigK : smallK;
    const m = mood === 'idle' && (t * 0.9 + ph * 1.37) % 3.4 < 0.13 ? 'blink' : mood;
    const k = r / 32;
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(k * (o.sx ?? 1), k * (o.sy ?? 1));
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    // turn a part about its pivot and back again: cheaper than save and restore
    const part = (p: Part, name: string): void => {
      const a = angleFor(p.name, t, mood, ph);
      ctx.translate(p.px, p.py);
      ctx.rotate(a);
      ctx.translate(-p.px, -p.py);
      A.draw(ctx, name, k0, BOX, p.draw);
      ctx.translate(p.px, p.py);
      ctx.rotate(-a);
      ctx.translate(-p.px, -p.py);
    };
    for (let i = 0; i < S.parts.length; i++) part(S.parts[i]!, key.parts[i]!);
    A.draw(ctx, key.body, k0, BOX, S.body);
    A.draw(ctx, key.face[m], k0, BOX, FACES[sp]![m]);
    for (let i = 0; i < S.front.length; i++) part(S.front[i]!, key.front[i]!);
    const acc = o.acc === true ? (me.lent ?? me.wear[sp]) : o.acc;
    if (acc) wardrobe.on(ctx, acc, sp);
    ctx.restore();
  }
  /** Faces that are ever drawn large; the others are painted should one be. */
  const LARGE: readonly Mood[] = ['idle', 'blink', 'fly', 'wow', 'dizzy', 'lean', 'angry'];
  function prewarm(): void {
    const c = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d')!;
    for (let sp = 0; sp < 4; sp++) for (const m of MOODS) { draw(c, sp, m, 0, 0, 16, 1); if (LARGE.includes(m)) draw(c, sp, m, 0, 0, 60, 1); }
  }
  const me: Cast = { draw, prewarm, atlases: [small, big, wardrobe.atlas], wear: [], lent: null, wardrobe };
  return me;
}
