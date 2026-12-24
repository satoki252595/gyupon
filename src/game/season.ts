/**
 * season: small surprises that change no rule. On three nights of December snow falls and the big
 * friends wear a lent hat; in one festival of five a friend with a golden light comes by.
 */
import type { Day } from '../sim/daily';

export const isSnow = ([, m, d]: Day): boolean => m === 12 && d >= 23 && d <= 25;
/** What all of them wear today, over their own. */
export const lentOn = (day: Day): string | null => (isSnow(day) ? 'santa' : null);

/** When the golden friend shows itself in the festival of this seed, in seconds; null: not in this one. */
export function goldAt(seed: number): number | null {
  const h = Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  return h % 5 === 0 ? 25 + ((h >>> 8) % 34) : null;
}

/** Snow over `w` by `h`: every flake is a function of the time, so nothing has to be kept. */
export function drawSnow(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, alpha = 0.8): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  for (let i = 0; i < 44; i++) {
    const a = (i * 0.6180339) % 1, b = (i * 0.7548777) % 1, r = 1.3 + ((i * 0.317) % 1) * 2.2, y = ((b + t * (0.028 + r * 0.011)) % 1) * (h + 16) - 8;
    const x = ((a * w + Math.sin(t * 0.8 + i * 1.9) * 14 + w) % w);
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}
