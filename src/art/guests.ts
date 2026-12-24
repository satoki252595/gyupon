/** guests: the chestnut, the bell, the teaching hand and small signs, in the materials of the cast. */
import { Atlas } from './atlas';
import { CAST } from './cast';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const BOX = { x: -40, y: -40, w: 80, h: 80 };
const ell = (g: Ctx, x: number, y: number, rx: number, ry: number, r = 0): void => { g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, TAU); };

function chestnut(g: Ctx): void {
  g.lineJoin = 'round';
  const spikes = (n: number, r0: number, r1: number, fill: string, line: string | null, turn: number): void => {
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU + turn, r = i % 2 ? r0 : r1 * (1 + 0.08 * Math.sin(i * 2.3));
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    if (line) { g.strokeStyle = line; g.lineWidth = 4; g.stroke(); }
    g.fillStyle = fill;
    g.fill();
  };
  spikes(17, 17, 28, '#a9702f', '#3c1d10', 0);
  spikes(15, 13, 22, '#d29a4d', null, 0.2);
  // the shell opens over a glossy nut with a grumpy face
  ell(g, 0, 3, 14, 12.5);
  g.strokeStyle = '#3c1d10'; g.lineWidth = 3; g.stroke();
  const gr = g.createRadialGradient(-5, -4, 1, 0, 3, 16);
  gr.addColorStop(0, '#e08a5a'); gr.addColorStop(0.5, '#a2482c'); gr.addColorStop(1, '#6d2a1c');
  g.fillStyle = gr; g.fill();
  ell(g, 0, 10.5, 9, 3.6); g.fillStyle = '#f3d2a2'; g.fill();
  g.fillStyle = g.strokeStyle = '#2b0d10'; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    ell(g, s * 5, 2.4, 2.1, 2.5); g.fill();
    g.lineWidth = 2; g.beginPath(); g.moveTo(s * 8.5, -2.8); g.lineTo(s * 2.4, -0.2); g.stroke();
    g.fillStyle = '#fff'; ell(g, s * 5 + 0.7, 1.6, 0.8, 0.8); g.fill(); g.fillStyle = '#2b0d10';
  }
  g.lineWidth = 1.8; g.beginPath(); g.moveTo(-3, 8.4); g.quadraticCurveTo(0, 5.8, 3, 8.4); g.stroke();
  ell(g, -7, -4, 3.4, 1.8, -0.6); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
}

function bell(g: Ctx, lit: boolean): void {
  g.lineJoin = g.lineCap = 'round';
  // cord bow
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -23); g.bezierCurveTo(s * 20, -38, s * 22, -18, 0, -23); g.strokeStyle = '#5a0f2c'; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#ff4560'; g.lineWidth = 3.6; g.stroke(); }
  ell(g, 0, 0, 24, 23);
  g.strokeStyle = '#5a2a0a'; g.lineWidth = 6; g.stroke();
  const gr = g.createRadialGradient(-8, -9, 2, 0, 0, 28);
  for (const [k, c] of (lit ? [[0, '#fffbd6'], [0.35, '#ffe05a'], [0.75, '#ffb21f'], [1, '#d97908']] : [[0, '#efe6d0'], [0.4, '#cdb888'], [1, '#8a7448']]) as [number, string][]) gr.addColorStop(k, c);
  g.fillStyle = gr; g.fill();
  g.strokeStyle = '#8f4a06'; g.lineWidth = 3; g.beginPath(); g.moveTo(-23, 2); g.quadraticCurveTo(0, 9, 23, 2); g.stroke();
  g.strokeStyle = 'rgba(255,250,200,.8)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-22, -1); g.quadraticCurveTo(0, 6, 22, -1); g.stroke();
  g.fillStyle = '#4a1a08'; ell(g, 0, 11.5, 4, 4); g.fill(); g.fillRect(-1.7, 12, 3.4, 10.5);
  ell(g, -9, -10, 6.5, 4, -0.6); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
}

function hand(g: Ctx): void {
  g.fillStyle = '#fff'; g.strokeStyle = '#3a2140'; g.lineWidth = 2.6; g.lineJoin = 'round';
  g.beginPath(); g.roundRect(-13, 16, 31, 27 - 6, 12); g.fill(); g.stroke();
  g.beginPath(); g.roundRect(-8, -5, 15, 34, 7.5); g.fill(); g.stroke();
  g.fillStyle = '#ffd9e6'; g.beginPath(); g.roundRect(-4.5, -2, 8, 8, 4); g.fill();
}

/** A coil of cord: one loop the player may still draw. */
function coil(g: Ctx, on: boolean): void {
  g.lineCap = 'round';
  for (const [w, c] of [[13, '#2a0a24'], [8, on ? '#fff8e8' : '#4d4470']] as [number, string][]) { ell(g, 0, 0, 15, 13); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  if (!on) return;
  g.strokeStyle = '#ff3355'; g.lineWidth = 3.6;
  g.beginPath();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.moveTo(Math.cos(a) * 12.2, Math.sin(a) * 10.4); g.lineTo(Math.cos(a + 0.22) * 18, Math.sin(a + 0.22) * 15.8); }
  g.stroke();
  ell(g, 0, 14, 4.6, 4.6); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = '#5a2a0a'; g.lineWidth = 2; g.stroke();
}

/** The lantern that stores the power of the finale. */
function power(g: Ctx): void {
  g.fillStyle = '#2a1230'; g.beginPath(); g.roundRect(-12, -28, 24, 8, 3); g.fill(); g.beginPath(); g.roundRect(-12, 20, 24, 8, 3); g.fill();
  ell(g, 0, 0, 24, 22); g.strokeStyle = '#5a0f2c'; g.lineWidth = 5; g.stroke();
  const gr = g.createRadialGradient(-4, 0, 2, 0, 0, 26);
  gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.45, '#ff7a4a'); gr.addColorStop(1, '#d4203a');
  g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(120,20,40,.4)'; g.lineWidth = 2;
  for (const y of [-12, -4, 4, 12]) { g.beginPath(); g.moveTo(-22, y); g.quadraticCurveTo(0, y + 5, 22, y); g.stroke(); }
}

export type Guest = 'chestnut' | 'bell' | 'bell-off' | 'hand' | 'coil' | 'coil-off' | 'power';
const PAINT: Record<Guest, (g: Ctx) => void> = {
  chestnut, bell: (g) => bell(g, true), 'bell-off': (g) => bell(g, false), hand, coil: (g) => coil(g, true), 'coil-off': (g) => coil(g, false), power,
};

export class Guests {
  readonly atlas = new Atlas('guests', 512);
  private readonly scale: number;
  constructor(scale: number) {
    this.scale = Math.min(3.4, scale * 1.3);
  }
  /** Paint all of them now. */
  prewarm(): void {
    for (const [what, paint] of Object.entries(PAINT)) this.atlas.get(what, this.scale, BOX, paint);
  }
  /** `k`: size, 1 = the units it was painted in (about 50 px wide). */
  draw(ctx: Ctx, what: Guest, x: number, y: number, k = 1, rot = 0, sx = 1, sy = 1): void {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.scale(k * sx, k * sy);
    this.atlas.draw(ctx, what, this.scale, BOX, PAINT[what]);
    ctx.restore();
  }
}

export const glowOf = (c: number): string => CAST[c]!.glow;
