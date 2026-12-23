/**
 * background: the night festival, drawn in code (ported 1:1 from the style frame). It fills any
 * portrait size; `x0` lets it reach past the sides of the world.
 */
import { isEmpty } from './atlas';
import type { SelfHealing } from '../shell/repaint';

type Ctx = CanvasRenderingContext2D;
export interface Background extends SelfHealing {
  horizon: number;
  tall: boolean;
  drawStatic(ctx: Ctx): void;
  drawSky(ctx: Ctx, t: number): void;
  drawStrings(ctx: Ctx, t: number, fever: boolean, dark?: number): void;
  dispose(): void;
}
const TAU = Math.PI * 2;

function rng(seed: number): () => number { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export function glowSprite(rgb: string, size = 128, core = 0): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!, h = size / 2;
  const gr = g.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, `rgba(${rgb},${core ? 1 : 0.75})`); gr.addColorStop(0.3, `rgba(${rgb},0.34)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}

// a paper lantern prop (not the creature): no face, smaller, hung on strings
function lanternSprite(body: string, dark: string, dpr: number): HTMLCanvasElement {
  const c = document.createElement('canvas'), w = 22, h = 30; c.width = w * dpr * 1.3; c.height = h * dpr * 1.3;
  const g = c.getContext('2d')!; g.scale(dpr * 1.3, dpr * 1.3); g.translate(w / 2, h / 2);
  const gr = g.createRadialGradient(-2, 0, 1, 0, 0, 13); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.45, body); gr.addColorStop(1, dark);
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 9, 11, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(90,20,30,.35)'; g.lineWidth = 0.8;
  for (const y of [-6, -2, 2, 6]) { g.beginPath(); g.moveTo(-8.5, y); g.quadraticCurveTo(0, y + 2, 8.5, y); g.stroke(); }
  g.fillStyle = '#2a1230'; g.fillRect(-5, -13, 10, 3.2); g.fillRect(-5, 9.6, 10, 3);
  return c;
}

function stall(g: Ctx, x: number, base: number, w: number, stripe: string, r: () => number): void {
  const h = w * 0.5;
  // lit interior
  const gr = g.createLinearGradient(0, base - h, 0, base);
  gr.addColorStop(0, '#ffdf8a'); gr.addColorStop(1, '#ff8a4a');
  g.fillStyle = gr; g.fillRect(x + 5, base - h + 6, w - 10, h - 14);
  // goods and keeper silhouettes
  g.fillStyle = 'rgba(80,25,60,.55)';
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + 12 + i * (w - 24) / 4, base - 13 - r() * 5, 3.5 + r() * 2.5, 0, TAU); g.fill(); }
  g.fillStyle = '#3a1c55'; g.fillRect(x + 2, base - 11, w - 4, 13);
  g.fillStyle = '#55286a'; g.fillRect(x + 4, base - h + 4, 3.5, h - 4); g.fillRect(x + w - 7.5, base - h + 4, 3.5, h - 4);
  // striped awning with scalloped hem
  const n = 6, sw = (w + 8) / n;
  for (let i = 0; i < n; i++) {
    const sx = x - 4 + i * sw;
    g.fillStyle = i % 2 ? '#fbe9e4' : stripe;
    g.beginPath(); g.moveTo(x + w / 2 + (sx - x - w / 2) * 0.72, base - h - 13); g.lineTo(x + w / 2 + (sx + sw - x - w / 2) * 0.72, base - h - 13);
    g.lineTo(sx + sw, base - h + 4); g.arc(sx + sw / 2, base - h + 4, sw / 2, 0, Math.PI); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(40,10,70,.22)'; g.fillRect(x - 4, base - h - 13, w + 8, 6);
}

function yagura(g: Ctx, x: number, base: number, s: number): void {
  g.save(); g.translate(x, base); g.scale(s, s);
  g.strokeStyle = '#241048'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-28, 0); g.lineTo(-20, -74); g.moveTo(28, 0); g.lineTo(20, -74); g.moveTo(-25, -24); g.lineTo(23, -52); g.moveTo(25, -24); g.lineTo(-23, -52); g.stroke();
  // red-and-white curtain
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f6dfe6' : '#d93a5e'; g.fillRect(-27 + i * 6.75, -62, 6.8, 13); }
  g.fillStyle = '#241048'; g.fillRect(-30, -51, 60, 4);
  // taiko
  g.fillStyle = '#8a3040'; g.beginPath(); g.ellipse(0, -75, 13, 12, 0, 0, TAU); g.fill();
  g.fillStyle = '#ffe2b8'; g.beginPath(); g.ellipse(0, -75, 8.5, 9, 0, 0, TAU); g.fill();
  // roof
  g.fillStyle = '#2c1456'; g.beginPath(); g.moveTo(-36, -92); g.quadraticCurveTo(-18, -96, 0, -112); g.quadraticCurveTo(18, -96, 36, -92); g.quadraticCurveTo(0, -86, -36, -92); g.fill();
  g.fillRect(-21, -92, 3, 22); g.fillRect(18, -92, 3, 22);
  g.fillStyle = '#ffd86b'; g.beginPath(); g.arc(0, -113, 3.5, 0, TAU); g.fill();
  g.restore();
}

export function createBackground(W: number, H: number, dpr: number, o: { horizon?: number; name?: string } = {}): Background {
  const horizon = Math.round(o.horizon ?? Math.max(122, Math.min(200, H * 0.215)));
  const tall = horizon > 240;                                   // title composition: a big open sky
  const st = document.createElement('canvas'); st.width = Math.round(W * dpr); st.height = Math.round(H * dpr);
  const g = st.getContext('2d')!;
  const paint = (): void => {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const r = rng(77);

  // sky: ink blue to festival rose
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0e0a30'); sky.addColorStop(0.45, '#2b1a66'); sky.addColorStop(0.8, '#6d2f8c'); sky.addColorStop(1, '#e26a7e');
  g.fillStyle = sky; g.fillRect(0, 0, W, horizon + 2);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,240,220,${0.25 + r() * 0.6})`; const s = r() < 0.12 ? 2 : 1; g.fillRect(r() * W, r() * horizon * 0.75, s, s); }
  // moon
  // the moon sits behind the drum tower
  const mx = W * 0.3 + (tall ? 22 : 10), my = horizon - (tall ? 150 : 72);
  g.drawImage(glowSprite('255,236,190'), mx - 58, my - 58, 116, 116);
  g.fillStyle = '#fff2cc'; g.beginPath(); g.arc(mx, my, 19, 0, TAU); g.fill();
  g.fillStyle = 'rgba(230,190,130,.4)'; for (const [dx, dy, rr] of [[-4, -3, 3.5], [4, 2, 2.6], [-2, 5, 2]] as [number, number, number][]) { g.beginPath(); g.arc(mx + dx, my + dy, rr, 0, TAU); g.fill(); }
  // far trees
  const hill = (base: number, col: string, amp: number, step: number): void => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, horizon + 4);
    for (let x = -step; x <= W + step; x += step) g.arc(x, base - r() * amp, step * 0.75, Math.PI, 0);
    g.lineTo(W, horizon + 4); g.fill();
  };
  hill(horizon - 24, '#4a2272', 16, 26);
  hill(horizon - 10, '#321a62', 9, 19);
  yagura(g, W * 0.3, horizon - 2, tall ? 1.15 : Math.min(1, horizon / 150) * 0.86);
  // stalls along the horizon
  const n = Math.max(4, Math.round(W / 84)), sw = W / n;
  const stripes = ['#e8405c', '#2f9fd8', '#f0a022', '#35b37a', '#a25be0'];
  for (let i = 0; i < n; i++) {
    if (Math.abs((i + 0.5) * sw - W * 0.3) < sw * 0.55) continue;      // gap for the tower
    stall(g, i * sw + sw * 0.1, horizon + 4, sw * 0.8, stripes[i % 5]!, r);
  }

  // ground: lantern-lit festival plaza, kept low in contrast so the cast reads
  const gr = g.createLinearGradient(0, horizon, 0, H);
  gr.addColorStop(0, '#70397e'); gr.addColorStop(0.09, '#4c2c7a'); gr.addColorStop(0.45, '#2e2266'); gr.addColorStop(1, '#1d174a');
  g.fillStyle = gr; g.fillRect(0, horizon + 4, W, H - horizon);
  g.fillStyle = 'rgba(255,190,110,.5)'; g.fillRect(0, horizon + 4, W, 1.5);
  // paving stones in rows that grow toward the viewer
  let y = horizon + 14, row = 0;
  while (y < H + 30) {
    const k = (y - horizon) / (H - horizon), hh = 12 + 30 * k, ww = hh * 2.1;
    for (let x = -ww + (row % 2) * ww / 2; x < W + ww; x += ww) {
      g.fillStyle = `rgba(${r() < 0.5 ? '190,160,255' : '120,150,255'},${0.025 + r() * 0.045})`;
      g.beginPath(); g.roundRect(x + 2, y, ww - 4, hh - 3, hh * 0.42); g.fill();
    }
    y += hh; row++;
  }
  // the dance circle painted on the plaza gives the floor a centre
  const rcx = W / 2, rcy = horizon + (H - horizon) * 0.55, rr = W * 0.43;
  g.save(); g.translate(rcx, rcy); g.scale(1, 0.86);
  for (const [k, a, lw] of [[1, 0.13, 7], [0.9, 0.08, 2], [0.42, 0.07, 3]] as [number, number, number][]) { g.strokeStyle = `rgba(255,170,190,${a})`; g.lineWidth = lw; g.beginPath(); g.arc(0, 0, rr * k, 0, TAU); g.stroke(); }
  g.fillStyle = 'rgba(255,200,150,.11)';
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.beginPath(); g.ellipse(Math.cos(a) * rr * 0.73, Math.sin(a) * rr * 0.73, 11, 5, a + 1.57, 0, TAU); g.fill(); }
  g.restore();
  // warm light pools spilling from stalls and lanterns
  g.globalCompositeOperation = 'lighter';
  const warm = glowSprite('255,140,90'), rose = glowSprite('210,80,190'), cool = glowSprite('70,120,255');
  g.globalAlpha = 0.34; g.drawImage(warm, -W * 0.35, horizon - 40, W * 0.9, 170); g.drawImage(warm, W * 0.45, horizon - 40, W * 0.9, 170);
  g.globalAlpha = 0.2; g.drawImage(rose, -W * 0.45, H * 0.45, W, H * 0.42); g.drawImage(cool, W * 0.35, H * 0.62, W, H * 0.45);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // dropped paper confetti
  const cc = ['#ff7a9c', '#ffd35a', '#7fe0ff', '#a8f07a'];
  for (let i = 0; i < W * (H - horizon) / 5200; i++) {
    g.save(); g.translate(r() * W, horizon + 14 + r() * (H - horizon - 20)); g.rotate(r() * 6); g.globalAlpha = 0.28; g.fillStyle = cc[(r() * 4) | 0]!; g.fillRect(-3, -1.3, 6, 2.6); g.restore();
  }
  // vignette
  const v = g.createRadialGradient(W / 2, H * 0.56, Math.min(W, H) * 0.35, W / 2, H * 0.56, H * 0.72);
  v.addColorStop(0, 'rgba(10,4,30,0)'); v.addColorStop(1, 'rgba(10,4,30,.42)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  };
  paint();
  const r = rng(78);

  const lanterns = [lanternSprite('#ff5a4a', '#b3163a', dpr), lanternSprite('#ffc23c', '#d96a10', dpr), lanternSprite('#ff8ac0', '#b32a80', dpr)];
  const halo = [glowSprite('255,100,80'), glowSprite('255,190,70'), glowSprite('255,120,200'), glowSprite('120,230,255')];
  const sky2 = Array.from({ length: 6 }, () => ({ x: r() * W, p: r(), s: 2.5 + r() * 2.5, v: 0.012 + r() * 0.012 }));
  const twinkle = Array.from({ length: 14 }, () => ({ x: r() * W, y: r() * horizon * 0.6, p: r() * 6 }));
  const flies = Array.from({ length: 16 }, () => ({ x: r() * W, y: horizon + 20 + r() * (H - horizon - 30), p: r() * 9, s: 7 + r() * 9 }));
  const fly = glowSprite('255,224,140', 64, 1);

  // one sagging string of lanterns from (x0,y0) to (x1,y1)
  function string(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, sag: number, count: number, t: number, fever: boolean, off: number, size: number, lit: number): void {
    const at = (u: number): [number, number] => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag];
    ctx.strokeStyle = 'rgba(30,10,40,.9)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let u = 0; u <= 1.001; u += 0.05) ctx.lineTo(...at(u));
    ctx.stroke();
    for (let i = 0; i < count; i++) {
      const [x, y] = at((i + 0.5) / count), sw = Math.sin(t * 1.7 + i * 0.9 + off) * (fever ? 0.28 : 0.09);
      const beat = fever ? ((Math.floor(t * 8) + i + off) % 3 === 0 ? 1 : 0.45) : 0.55 + Math.sin(t * 2.2 + i * 1.3) * 0.08;
      const k = (i + off) % 3;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = beat * lit;
      const gs = size * (fever ? 3.6 : 2.7);
      ctx.drawImage(halo[fever ? (i + Math.floor(t * 4)) % 4 : k]!, x - gs / 2, y + size * 0.55 - gs / 2, gs, gs);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
      ctx.drawImage(lanterns[k]!, -size * 0.5, -size * 0.04, size, size * 30 / 22);
      ctx.restore();
    }
  }

  return {
    name: o.name ?? 'background', horizon, tall,
    lost: () => isEmpty(st),
    heal: paint,
    blank: () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, st.width, st.height); },
    dispose: () => { st.width = st.height = 0; },
    drawStatic(ctx) { ctx.drawImage(st, 0, 0, W, H); },
    // behind fireworks: twinkles and rising sky lanterns
    drawSky(ctx, t) {
      ctx.fillStyle = '#fff';
      for (const s of twinkle) { const a = Math.max(0, Math.sin(t * 2.3 + s.p)); ctx.globalAlpha = a; ctx.fillRect(s.x - 2.5 * a, s.y - 0.5, 5 * a + 1, 1); ctx.fillRect(s.x, s.y - 2.5 * a - 0.5, 1, 5 * a + 1); }
      for (const s of sky2) {
        const u = (s.p + t * s.v) % 1, y = horizon * (0.85 - u * 0.95), x = s.x + Math.sin(t * 0.5 + s.p * 9) * 9;
        ctx.globalAlpha = 0.6 * (1 - u); ctx.drawImage(halo[1]!, x - s.s * 4, y - s.s * 4, s.s * 8, s.s * 8);
        ctx.globalAlpha = 0.95 * (1 - u * 0.8); ctx.fillStyle = '#ffdc8a'; ctx.beginPath(); ctx.roundRect(x - s.s / 2, y - s.s * 0.65, s.s, s.s * 1.3, s.s * 0.3); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const f of flies) { const x = f.x + Math.sin(t * 0.4 + f.p) * 22, y = f.y + Math.cos(t * 0.33 + f.p * 2) * 16; ctx.globalAlpha = 0.25 + 0.3 * Math.max(0, Math.sin(t * 1.8 + f.p)); ctx.drawImage(fly, x - f.s / 2, y - f.s / 2, f.s, f.s); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    },
    // the strings hang in front of the sky, above the play area
    drawStrings(ctx, t, fever, dark = 0) {
      const n = Math.round(W / 46);
      string(ctx, -10, horizon - 30, W + 10, horizon - 34, 22, n, t, fever, 0, 15, 1 - dark);
      if (tall) string(ctx, -10, horizon - 118, W + 10, horizon - 92, 30, n - 2, t, fever, 1, 13, 1 - dark);
    },
  };
}
