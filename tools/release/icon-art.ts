/** Icon and social card, drawn with the real cast. icons.mjs bundles this and runs it in a page. */
import { createCast } from '../../src/art/cast';
import { createBackground, glowSprite } from '../../src/art/background';
import { drawRope } from '../../src/art/effects';
import { FestText } from '../../src/art/text';
import { titleLines } from '../../src/game/screens';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** One flies out of the rope, two push. Drawn around (256, 256) in a field of 512. */
function scene(ctx: Ctx, scale: number): void {
  const cast = createCast(scale), t = 0.35;
  const ring = (a: number, b: number): [number, number][] => Array.from({ length: 40 }, (_, i) => { const q = a + ((b - a) * i) / 39; return [256 + Math.cos(q) * 188, 384 + Math.sin(q) * 74]; });
  const glow = glowSprite('255,150,90', 512);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glow, -20, -70, 552, 552);
  ctx.drawImage(glow, 90, 20, 330, 330);
  ctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.translate(256, 384); ctx.scale(3, 3); ctx.translate(-256, -384);
  const small = (P: [number, number][]): [number, number][] => P.map(([x, y]) => [256 + (x - 256) / 3, 384 + (y - 384) / 3]);
  drawRope(ctx, small(ring(Math.PI, TAU)), t, { width: 9, mood: 'go' });
  ctx.restore();
  cast.draw(ctx, 2, 'lean', 142, 366, 78, t, { rot: 0.16 });
  cast.draw(ctx, 1, 'lean', 370, 366, 78, t, { rot: -0.16 });
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineCap = 'round'; ctx.lineWidth = 11;
  for (const [x, y, l] of [[176, 288, 34], [256, 326, 34], [336, 288, 34]] as [number, number, number][]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (x - 256) * 0.12, y + l); ctx.stroke(); }
  cast.draw(ctx, 0, 'fly', 256, 178, 122, t, { rot: 0.08, sx: 0.98, sy: 1.03 });
  ctx.save(); ctx.translate(256, 384); ctx.scale(3, 3); ctx.translate(-256, -384);
  drawRope(ctx, small(ring(0, Math.PI)), t, { width: 9, mood: 'go' });
  ctx.restore();
}

function night(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, Math.max(w, h) * 0.75);
  g.addColorStop(0, '#ff7a5a'); g.addColorStop(0.36, '#8d3a92'); g.addColorStop(1, '#1b1440');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

export function icon(ctx: Ctx, size: number, zoom: number): void {
  const k = size / 512;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  night(ctx, 512, 512);
  ctx.translate(256, 262); ctx.scale(zoom, zoom); ctx.translate(-256, -262);
  scene(ctx, k * zoom);
}

export function card(ctx: Ctx, title: string): void {
  const bg = createBackground(600, 315, 2, { horizon: 190, name: 'card' });
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  bg.drawStatic(ctx); bg.drawSky(ctx, 1); bg.drawStrings(ctx, 1, true);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.save(); ctx.translate(690, 70); ctx.scale(1, 1); scene(ctx, 1); ctx.restore();
  createCast(1).draw(ctx, 3, 'fly', 590, 520, 74, 0.3, { rot: -0.1 });
  const text = new FestText(1);
  titleLines(title).forEach((l, i) => text.draw(ctx, l, 330, 175 + i * 175, 178, { style: i ? 'pink' : 'gold', maxW: 640 }));
}

