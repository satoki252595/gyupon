/**
 * effects: particles, fireworks, rays, the festival cord and the exploding number (the look of
 * the style frame, ported). They move in ticks of the simulation; `alpha` fills in between two
 * ticks, so slow motion stays smooth. Chance comes from a seeded generator of its own.
 */
import { mulberry32 } from '../sim/rng';
import { glowSprite } from './background';
import type { FestText } from './text';

type Ctx = CanvasRenderingContext2D;
type P2 = readonly [number, number];
const TAU = Math.PI * 2;

export const FW: [string, string][] = [
  ['#ff7a5a', '#ffd2b0'], ['#ffd23f', '#fff6b8'], ['#5fd6ff', '#e0f8ff'], ['#86f06a', '#e6ffd0'], ['#ff6fc0', '#ffd6ee'],
];
const GLOW_RGB = ['255,120,90', '255,205,70', '100,205,255', '130,240,110', '255,110,200', '255,255,255'];
export type Burst = 'ball' | 'ring' | 'heart' | 'star';

interface Spark { x: number; y: number; vx: number; vy: number; t: number; life: number; col: string; w: number }
interface Bit { k: 'star' | 'puff' | 'conf' | 'heart' | 'spike'; x: number; y: number; vx: number; vy: number; g: number; t: number; life: number; s: number; col: string; spin: number }
interface Ring { x: number; y: number; R: number; col: string; glow: number; a: number; life: number; t: number; w: number }
interface Rocket { x: number; y: number; y0: number; y1: number; ci: number; power: number; shape: Burst; t: number; life: number }
interface Rays { x: number; y: number; R: number; n: number; col: string; t: number; life: number; a0: number }

const MAX_SPARK = 520;
const MAX_BITS = 320;

export class Fx {
  readonly glows = GLOW_RGB.map((c) => glowSprite(c));
  /** Fewer sparks when the frame time is short of room (0.4..1). */
  thrift = 1;
  private rand = mulberry32(5);
  private readonly sparks: Spark[] = [];
  private readonly bits: Bit[] = [];
  private readonly rings: Ring[] = [];
  private readonly rockets: Rocket[] = [];
  private readonly raysL: Rays[] = [];
  private readonly groups = new Map<string, { col: string; band: number; w: number; list: Spark[] }>();

  rnd(a: number, b: number): number {
    return a + this.rand() * (b - a);
  }
  count(): number {
    return this.sparks.length + this.bits.length + this.rings.length;
  }
  reset(): void {
    this.rand = mulberry32(5);
    this.sparks.length = this.bits.length = this.rings.length = this.rockets.length = this.raysL.length = 0;
  }

  /** Speed lines shooting out of an impact. */
  rays(x: number, y: number, R: number, n = 14, col = '#fff', life = 0.3): void {
    this.raysL.push({ x, y, R, n, col, t: 0, life, a0: this.rnd(0, TAU) });
  }
  star(x: number, y: number, col: string, n = 6, speed = 160, size = 6): void {
    for (let i = 0; i < n * this.thrift && this.bits.length < MAX_BITS; i++) {
      const a = this.rnd(0, TAU), v = speed * this.rnd(0.35, 1.2);
      this.bits.push({ k: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 380, t: 0, life: this.rnd(0.45, 0.8), s: size * this.rnd(0.6, 1.3), col: i % 3 ? col : '#fff', spin: this.rnd(-9, 9) });
    }
  }
  puff(x: number, y: number, n = 5, size = 9, col = '255,250,240'): void {
    for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) {
      const a = (i / n) * TAU + this.rnd(-0.3, 0.3);
      this.bits.push({ k: 'puff', x, y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, g: -30, t: 0, life: this.rnd(0.3, 0.5), s: size * this.rnd(0.6, 1.2), col: `rgb(${col})`, spin: 0 });
    }
  }
  spikes(x: number, y: number, n = 10): void {
    for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) {
      const a = (i / n) * TAU, v = this.rnd(120, 220);
      this.bits.push({ k: 'spike', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 420, t: 0, life: this.rnd(0.4, 0.7), s: this.rnd(5, 8), col: i % 2 ? '#8a5a2c' : '#c79558', spin: this.rnd(-12, 12) });
    }
  }
  confetti(W: number, n: number): void {
    const cc = ['#ff6f8f', '#ffd23f', '#5fd6ff', '#86f06a', '#fff', '#c08bff'];
    for (let i = 0; i < n * this.thrift && this.bits.length < MAX_BITS; i++) this.bits.push({ k: 'conf', x: this.rnd(0, W), y: this.rnd(-260, -10), vx: this.rnd(-35, 35), vy: this.rnd(120, 260), g: 20, t: 0, life: this.rnd(2, 3.4), s: this.rnd(4, 7), col: cc[i % 6]!, spin: this.rnd(4, 10) });
  }
  heart(x: number, y: number, n = 3): void {
    for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) this.bits.push({ k: 'heart', x: x + this.rnd(-10, 10), y, vx: this.rnd(-35, 35), vy: this.rnd(-90, -50), g: 40, t: 0, life: this.rnd(0.6, 0.9), s: this.rnd(5, 8), col: '#ff6fae', spin: 0 });
  }
  ring(x: number, y: number, R: number, col = '#fff', life = 0.4, w = 7): void {
    this.rings.push({ x, y, R, col, glow: -1, a: 1, life, t: 0, w });
  }
  flashAt(x: number, y: number, ci: number, size: number, life = 0.3): void {
    this.rings.push({ x, y, R: size, col: '', glow: ci, a: 0.9, life, t: 0, w: 0 });
  }
  burst(x: number, y: number, ci: number, power = 1, shape: Burst = 'ball'): void {
    ci %= FW.length;
    const [c1, c2] = FW[ci]!;
    const n = Math.round((shape === 'ball' ? 34 : 30) * Math.min(1.6, 0.7 + power * 0.3) * this.thrift);
    const v = 62 + 40 * power;
    for (let i = 0; i < n && this.sparks.length < MAX_SPARK; i++) {
      const a = (i / n) * TAU;
      let dx = Math.cos(a), dy = Math.sin(a), k = 1;
      if (shape === 'ball') k = i % 2 ? this.rnd(0.85, 1) : this.rnd(0.35, 0.65);
      if (shape === 'heart') { dx = Math.pow(Math.sin(a), 3); dy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15; }
      if (shape === 'star') k = 0.55 + 0.55 * Math.pow(Math.abs(Math.cos(a * 2.5)), 3);
      this.sparks.push({ x, y, vx: dx * v * k * 2.2, vy: dy * v * k * 2.2, t: 0, life: this.rnd(0.75, 1.15) * (0.85 + power * 0.18), col: k < 0.7 && shape === 'ball' ? c2 : c1, w: 1.4 + power * 0.8 });
    }
    this.rings.push({ glow: ci, x, y, R: 34 + power * 30, life: 0.5, t: 0, a: 0.55, col: '', w: 0 });
  }
  rocket(x: number, y0: number, y1: number, ci: number, power = 1, shape: Burst = 'ball', delay = 0): void {
    this.rockets.push({ x, y: y0, y0, y1, ci, power, shape, t: -delay, life: 0.34 });
  }

  update(dt: number): void {
    for (const r of this.rockets) {
      r.t += dt;
      if (r.t > 0) r.y = r.y0 + (r.y1 - r.y0) * (1 - (1 - Math.min(1, r.t / r.life)) ** 2);
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i]!;
      if (r.t < r.life) continue;
      this.rockets.splice(i, 1);
      this.burst(r.x, r.y, r.ci, r.power, r.shape);
    }
    const drag = Math.pow(0.07, dt), slow = Math.pow(0.2, dt);
    for (const p of this.sparks) { p.t += dt; p.vx *= drag; p.vy = p.vy * drag + 55 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (const p of this.bits) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.k !== 'conf') p.vx *= slow; }
    for (const p of this.rings) p.t += dt;
    for (const p of this.raysL) p.t += dt;
    sweep(this.sparks);
    sweep(this.bits);
    sweep(this.rings);
    sweep(this.raysL);
  }

  /** `d`: seconds since the last tick. */
  drawSky(ctx: Ctx, d = 0): void {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.rings) {
      if (p.glow < 0) continue;
      const k = Math.min(1, (p.t + d) / p.life), s = p.R * (0.6 + k * 0.6) * 2;
      ctx.globalAlpha = (1 - k) * p.a;
      ctx.drawImage(this.glows[p.glow]!, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.lineCap = 'round';
    // streaks in batches by colour and fade band: a handful of strokes for hundreds of sparks
    for (const g of this.groups.values()) g.list.length = 0;
    for (const p of this.sparks) {
      const band = Math.min(3, Math.floor((p.t / p.life) * 4)), key = p.col + band;
      let g = this.groups.get(key);
      if (!g) this.groups.set(key, (g = { col: p.col, band, w: p.w, list: [] }));
      g.w = p.w;
      g.list.push(p);
    }
    for (const g of this.groups.values()) {
      if (!g.list.length) continue;
      ctx.globalAlpha = [1, 0.85, 0.55, 0.25][g.band]!;
      ctx.strokeStyle = g.col;
      ctx.lineWidth = g.w * (1 - g.band * 0.18) + 0.4;
      ctx.beginPath();
      for (const p of g.list) { const x = p.x + p.vx * d, y = p.y + p.vy * d; ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.07, y - p.vy * 0.07); }
      ctx.stroke();
      if (g.band < 2) { ctx.fillStyle = '#fff'; ctx.beginPath(); for (const p of g.list) ctx.rect(p.x + p.vx * d - 1, p.y + p.vy * d - 1, 2, 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    for (const r of this.rockets) {
      if (r.t <= 0) continue;
      ctx.drawImage(this.glows[r.ci % 5]!, r.x - 9, r.y - 9, 18, 18);
      ctx.strokeStyle = FW[r.ci % 5]![1];
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x, r.y + 18); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  drawGround(ctx: Ctx, d = 0): void {
    for (const p of this.raysL) {
      const k = Math.min(1, (p.t + d) / p.life);
      ctx.fillStyle = p.col;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      for (let i = 0; i < p.n; i++) {
        const a = p.a0 + (i / p.n) * TAU, r0 = p.R * (0.25 + k * 0.8), r1 = p.R * (0.7 + k * 0.7) * (i % 2 ? 1 : 1.35), w = 0.075 * (1 - k);
        ctx.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0);
        ctx.lineTo(p.x + Math.cos(a - w) * r1, p.y + Math.sin(a - w) * r1);
        ctx.lineTo(p.x + Math.cos(a + w) * r1, p.y + Math.sin(a + w) * r1);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of this.rings) {
      if (p.glow >= 0) continue;
      const k = Math.min(1, (p.t + d) / p.life), rr = p.R * (0.2 + 0.8 * (1 - (1 - k) ** 3));
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = p.col;
      ctx.lineWidth = p.w * (1 - k) + 0.8;
      ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.stroke();
    }
    for (const p of this.bits) {
      const k = Math.min(1, (p.t + d) / p.life), x = p.x + p.vx * d, y = p.y + p.vy * d;
      ctx.globalAlpha = Math.min(1, 2.4 * (1 - k));
      ctx.fillStyle = p.col;
      ctx.beginPath();
      if (p.k === 'star') {
        const rot = (p.t + d) * p.spin, s = p.s * (1 - k * 0.4);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + rot, q = i % 2 ? s * 0.5 : s * 1.15; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      } else if (p.k === 'puff') {
        ctx.globalAlpha = 0.85 * (1 - k);
        ctx.arc(x, y, p.s * (0.6 + k), 0, TAU);
      } else if (p.k === 'conf') {
        const c = Math.cos((p.t + d) * p.spin), s = Math.sin((p.t + d) * p.spin * 0.7);
        ctx.moveTo(x - p.s * c, y - p.s * s); ctx.lineTo(x + p.s * s * 0.5, y - p.s * 0.5 * c); ctx.lineTo(x + p.s * c, y + p.s * s); ctx.lineTo(x - p.s * s * 0.5, y + p.s * 0.5 * c);
      } else if (p.k === 'spike') {
        const a = (p.t + d) * p.spin, c = Math.cos(a) * p.s, s = Math.sin(a) * p.s;
        ctx.moveTo(x + c, y + s); ctx.lineTo(x - s * 0.3, y + c * 0.3); ctx.lineTo(x - c * 0.6, y - s * 0.6); ctx.lineTo(x + s * 0.3, y - c * 0.3);
      } else heartPath(ctx, x, y, p.s);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function sweep(a: { t: number; life: number }[]): void {
  let j = 0;
  for (const p of a) if (p.t < p.life) a[j++] = p;
  a.length = j;
}

export function heartPath(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.moveTo(x, y + s);
  ctx.bezierCurveTo(x - s * 1.7, y - s * 0.2, x - s * 0.8, y - s * 1.4, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.8, y - s * 1.4, x + s * 1.7, y - s * 0.2, x, y + s);
}

// ------------------------------------------------------------ the cord
function smooth(ctx: Ctx, P: readonly P2[], closed?: boolean): void {
  ctx.beginPath();
  ctx.moveTo(P[0]![0], P[0]![1]);
  for (let i = 1; i < P.length - 1; i++) ctx.quadraticCurveTo(P[i]![0], P[i]![1], (P[i]![0] + P[i + 1]![0]) / 2, (P[i]![1] + P[i + 1]![1]) / 2);
  const e = P[P.length - 1]!;
  ctx.lineTo(e[0], e[1]);
  if (closed) ctx.closePath();
}
// The wave is for the eye only (a few px); hit tests use the raw path.
function whipped(P: readonly P2[], t: number, amp: number): P2[] {
  let d = 0;
  const out = new Array<P2>(P.length);
  for (let i = P.length - 1; i >= 0; i--) {
    const [x, y] = P[i]!, [ax, ay] = P[Math.max(0, i - 1)]!, [bx, by] = P[Math.min(P.length - 1, i + 1)]!;
    if (i < P.length - 1) d += Math.hypot(P[i + 1]![0] - x, P[i + 1]![1] - y);
    const L = Math.hypot(bx - ax, by - ay) || 1, k = Math.sin(d * 0.09 - t * 20) * amp * Math.min(1, d / 24) * Math.exp(-d / 130);
    out[i] = [x - ((by - ay) / L) * k, y + ((bx - ax) / L) * k];
  }
  return out;
}
export interface RopeOptions { closed?: boolean; mood?: 'go' | 'no' | 'idle'; alpha?: number; width?: number; tassel?: boolean; whip?: number; low?: boolean }
const HUES = {
  no: ['#9a93b8', '#6d668c', 'rgba(170,160,220,'],
  go: ['#fff8e8', '#ff3355', 'rgba(255,215,90,'],
  idle: ['#fff8e8', '#ff4a68', 'rgba(255,150,170,'],
} as const;
const HALO = [[4.2, 0.07], [2.8, 0.12], [1.9, 0.2]] as const;

export function drawRope(ctx: Ctx, P: readonly P2[], t: number, o: RopeOptions = {}): void {
  if (P.length < 2) return;
  if (o.whip) P = whipped(P, t, o.whip);
  const w = o.width ?? 6, a = o.alpha ?? 1, hue = HUES[o.mood ?? 'idle'];
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  smooth(ctx, P, o.closed);
  for (const [lw, al] of HALO) { ctx.strokeStyle = hue[2] + al * a + ')'; ctx.lineWidth = w * lw * (o.mood === 'go' ? 1 + Math.sin(t * 14) * 0.08 : 1); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = a;
  ctx.strokeStyle = '#3d0f2c'; ctx.lineWidth = w + 3.4; ctx.stroke();
  ctx.strokeStyle = hue[0]; ctx.lineWidth = w; ctx.stroke();
  // twist: short slanted strands laid along the path at even spacing
  ctx.strokeStyle = o.low && Math.sin(t * 16) > 0 ? '#ffd23f' : hue[1];
  ctx.lineWidth = w * 0.52;
  ctx.beginPath();
  const gap = w * 1.55, n = P.length + (o.closed ? 1 : 0);
  let carry = (t * (o.mood === 'go' ? 40 : 8)) % gap;
  for (let i = 1; i < n; i++) {
    const [x0, y0] = P[i - 1]!, [x1, y1] = P[i % P.length]!, L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 0.01) continue;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    let d = carry;
    for (; d < L; d += gap) {
      const x = x0 + ux * d, y = y0 + uy * d, h = w * 0.36;
      ctx.moveTo(x - uy * h - ux * h * 0.9, y + ux * h - uy * h * 0.9);
      ctx.lineTo(x + uy * h + ux * h * 0.9, y - ux * h + uy * h * 0.9);
    }
    carry = d - L;
  }
  ctx.stroke();
  if (o.tassel) {
    const e = P[P.length - 1]!, s = P[0]!;
    // a little bell at the start, a tassel under the finger
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#5a2a0a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s[0], s[1], 8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s[0] - 7, s[1] + 1); ctx.lineTo(s[0] + 7, s[1] + 1); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s[0] - 3, s[1] - 3, 2, 0, TAU); ctx.fill();
    ctx.translate(e[0], e[1]);
    for (let k = -2; k <= 2; k++) { ctx.strokeStyle = k % 2 ? '#ffd23f' : '#ff3d63'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(k * 4, 9, k * 6 + Math.sin(t * 9 + k) * 2.5, 17); ctx.stroke(); }
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#5a2a0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------ the exploding number
export const multTier = (n: number): number => (n >= 256 ? 4 : n >= 96 ? 3 : n >= 32 ? 2 : n >= 8 ? 1 : 0);

export function drawMult(ctx: Ctx, fx: Fx, text: FestText, n: number, x: number, y: number, base: number, t: number, bump: number, maxW: number, layer: 'back' | 'front'): void {
  const tier = multTier(n), size = base * (1 + tier * 0.16) * (1 + bump * 0.45);
  if (layer === 'back') {
    if (tier < 1) return;
    const s = size * (2.6 + tier * 0.25);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6 + bump * 0.4;
    ctx.drawImage(fx.glows[[1, 1, 4, 4, 1][tier]!]!, -s / 2, -s / 2, s, s);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (tier >= 2) sunburst(ctx, s, t, tier >= 4);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.07 + Math.sin(t * 20) * 0.03 * bump);
  text.draw(ctx, '×' + n, 0, 0, size, { style: tier >= 3 ? 'pink' : 'gold', fix: Math.min(66, size / (1 + bump * 0.45)), maxW, t, wave: tier >= 3 ? 2.5 : 0 });
  ctx.restore();
}
export function sunburst(ctx: Ctx, s: number, t: number, rainbow: boolean): void {
  ctx.save();
  ctx.rotate(t * 1.3);
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    ctx.fillStyle = rainbow ? `hsla(${Math.round((i * 360) / rays + t * 200) % 360},100%,68%,.6)` : i % 2 ? 'rgba(255,226,90,.5)' : 'rgba(255,110,170,.42)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, s * (0.4 + (i % 2) * 0.1), (i / rays) * TAU, ((i + 0.5) / rays) * TAU); ctx.fill();
  }
  ctx.restore();
}
