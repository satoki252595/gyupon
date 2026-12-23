/**
 * text: the shouted festival kana: dark drop keyline, white keyline, gradient face. Each letter
 * is painted once per style and size step and then drawn as a picture; painting three outlines
 * per letter and frame is what makes canvas text slow.
 */
import { Atlas } from './atlas';

type Ctx = CanvasRenderingContext2D;
export const FONT = '"Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif';
export type TextStyle = 'gold' | 'pink' | 'sky' | 'white' | 'red' | 'dim';

const GRADS: Record<TextStyle, [string, string, string]> = {
  gold: ['#fffbd6', '#ffe23f', '#ff9a1f'],
  pink: ['#ffffff', '#ffb3dc', '#ff4f9e'],
  sky: ['#f4feff', '#9fe6ff', '#2faeff'],
  white: ['#ffffff', '#ffffff', '#e6dcff'],
  red: ['#ffe0e0', '#ff8a8a', '#e8365a'],
  dim: ['#d9ccf5', '#d9ccf5', '#b9a9dd'],
};
const EM = 100;
const BOX = { x: -95, y: -95, w: 190, h: 190 };
/** Sizes the letters are painted in, device px. */
const STEPS = [26, 40, 60, 90, 140, 210, 300];
const LAYERS = ['dark', 'key', 'face'] as const;

export interface TextOptions {
  style?: TextStyle;
  /** The text shrinks to this width. */
  maxW?: number;
  /** Clock and height of the wave. */
  t?: number;
  wave?: number;
  /** Seconds since it appeared: letters pop in one after the other. */
  age?: number;
  align?: 'center' | 'left' | 'right';
}

export class FestText {
  readonly atlas = new Atlas('text');
  private readonly scale: number;
  private readonly widths = new Map<string, number>();
  private readonly ruler: Ctx;
  private readonly keys = new Map<string, string[]>();

  /** `scale`: device px per unit of the canvas. */
  constructor(scale: number) {
    this.scale = scale;
    this.ruler = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!;
    this.ruler.font = `800 ${EM}px ${FONT}`;
  }

  private advance(ch: string): number {
    let w = this.widths.get(ch);
    if (w === undefined) this.widths.set(ch, (w = this.ruler.measureText(ch).width / EM));
    return w;
  }

  width(str: string, size: number): number {
    let w = 0;
    for (const ch of str) w += this.advance(ch);
    return w * size;
  }

  /** Half the room a centred text takes, with its outline. */
  half(str: string, size: number, maxW = 9999): number {
    return Math.min(maxW, this.width(str, size) + size * 0.34) / 2;
  }

  draw(ctx: Ctx, str: string, x: number, y: number, size: number, o: TextOptions = {}): number {
    const { style = 'gold', maxW = 9999, t = 0, wave = 0, age = 9, align = 'center' } = o;
    let total = this.width(str, size);
    const pad = size * 0.3;
    if (total + pad > maxW) {
      const k = maxW / (total + pad);
      size *= k;
      total *= k;
    }
    const px = size * this.scale;
    let step = STEPS.length - 1;
    for (let i = 0; i < STEPS.length; i++) if (STEPS[i]! >= px * 0.92) { step = i; break; }
    const keyed = size >= 32 || (size >= 22 && style !== 'sky' && style !== 'white' && style !== 'dim');
    const lined = size >= 30;
    const left = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;
    const chars = [...str];
    const k = size / EM;
    for (let l = 0; l < 3; l++) {
      if (l === 1 && !keyed) continue;
      let cx = left;
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i]!;
        const w = this.advance(ch) * size;
        const at = cx + w / 2;
        cx += w;
        if (ch === ' ') continue;
        const pop = Math.min(1, Math.max(0, (age - i * 0.035) / 0.16));
        const sc = pop < 1 ? pop * (2 - pop) + Math.sin(pop * Math.PI) * 0.35 : 1;
        if (sc <= 0.02) continue;
        ctx.save();
        ctx.translate(at, y + (wave ? Math.sin(t * 8 + i * 0.9) * wave : 0));
        if (wave) ctx.rotate(Math.sin(t * 6 + i * 1.7) * 0.06);
        ctx.scale(k * sc, k * sc);
        this.glyph(ctx, l, ch, style, step, lined);
        ctx.restore();
      }
    }
    return total;
  }

  private glyph(ctx: Ctx, layer: number, ch: string, style: TextStyle, step: number, lined: boolean): void {
    const id = ch + style + (lined ? 1 : 0);
    let ks = this.keys.get(id);
    if (!ks) {
      ks = STEPS.flatMap((_, s) => LAYERS.map((name) => `${s}${name}${name === 'dark' ? '' : name === 'key' ? (style === 'white' || style === 'dim' ? 'w' : 'c') : style + (lined ? 1 : 0)}${ch}`));
      this.keys.set(id, ks);
    }
    this.atlas.draw(ctx, ks[step * 3 + layer]!, STEPS[step]! / EM, BOX, (g) => {
      g.font = `800 ${EM}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.miterLimit = 2;
      if (layer === 0) {
        g.strokeStyle = '#2c0b3f';
        g.lineWidth = EM * 0.3;
        g.strokeText(ch, 0, EM * 0.07);
      } else if (layer === 1) {
        g.strokeStyle = style === 'white' || style === 'dim' ? '#5b2a7a' : '#fff';
        g.lineWidth = EM * 0.15;
        g.strokeText(ch, 0, 0);
      } else {
        if (lined) {
          g.strokeStyle = '#7a1f5a';
          g.lineWidth = EM * 0.05;
          g.strokeText(ch, 0, 0);
        }
        const gr = g.createLinearGradient(0, -EM * 0.45, 0, EM * 0.45);
        GRADS[style].forEach((c, i) => gr.addColorStop(i / 2, c));
        g.fillStyle = gr;
        g.fillText(ch, 0, 0);
      }
    });
    if (this.atlas.bytes > 28e6) this.atlas.clear(); // a safety net: the pages stay few
  }
}
