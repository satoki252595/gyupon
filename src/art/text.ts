/**
 * text: the shouted festival kana: dark drop keyline, white keyline, gradient face. Each letter
 * is painted once per style and size step and then drawn as a picture; painting three outlines
 * per letter and frame is what makes canvas text slow.
 */
import { Atlas, type Piece } from './atlas';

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
/** Sizes the letters are painted in, device px; at 136 just 25 of them fill a page. */
const STEPS = [42, 72, 100, 136, 230];
/** A letter may be drawn this much larger than it was painted. The last step is for the logo. */
const STRETCH = 0.87;
const LAYERS = ['dark', 'key', 'face'] as const;
/** All three sheets together; reaching it would be a mistake in a word list. */
const MAX_BYTES = 66e6;
/** Room each layer needs around the em box, which holds every letter: [sides, above, below]. */
const ROOM = [[21, 14, 31], [13, 13, 16], [8, 8, 11]] as const;
/** Small letters in quiet colours do without the light outline. */
const isKeyed = (size: number, style: TextStyle): boolean => size >= 32 || (size >= 22 && style !== 'sky' && style !== 'white' && style !== 'dim');

/** One letter to paint ahead of time; jobs of one `size` fill the pages without gaps. */
export interface Job { size: number; paint: () => void }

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
  /** Paint the letters for this size, not for `size`: for words that swell for a moment. */
  fix?: number;
}

export class FestText {
  /** Letters every game needs: they stay. */
  readonly atlas = new Atlas('text');
  /** Letters of the screen that is on, or comes next: thrown away with it. */
  readonly near = new Atlas('text-near');
  /** The largest step, which only the logo needs: thrown away when a game starts. */
  readonly logo = new Atlas('text-logo');
  /** Where new letters go: only prepaint fills the sheet that stays. */
  into: 'atlas' | 'near' = 'near';
  /** So many letters may still be painted while this frame is drawn; the rest wait for the next. */
  budget = Infinity;
  private readonly scale: number;
  private readonly widths = new Map<string, number>();
  private readonly ruler: Ctx;
  private readonly keys = new Map<string, string[]>();
  private readonly boxes = new Map<string, { x: number; y: number; w: number; h: number }>();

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

  private stepFor(size: number): number {
    const px = size * this.scale;
    const i = STEPS.findIndex((s) => s >= px * STRETCH);
    return i < 0 ? STEPS.length - 1 : i;
  }

  /** What painting `str` ahead of time takes: one small job per letter and layer. */
  jobs(str: string, size: number, style: TextStyle, maxW = 9999, to = size): Job[] {
    const w = this.width(str, size) + size * 0.3;
    if (w > maxW) { to *= maxW / w; size *= maxW / w; }
    const out: Job[] = [];
    const chars = new Set([...str].filter((c) => c !== ' '));
    const done = new Set<string>();
    // the outlines depend on the size as well: go through every size that changes something
    for (const s of [size, 22, 30, 32, ...STEPS.map((q) => q / STRETCH / this.scale + 0.01), to].filter((s) => s >= size && s <= to).sort((a, b) => a - b)) {
      const step = this.stepFor(s), keyed = isKeyed(s, style), lined = s >= 30, id = `${step}${keyed}${lined}`;
      if (done.has(id)) continue;
      done.add(id);
      for (const ch of chars) for (let l = 0; l < 3; l++) if (l !== 1 || keyed) out.push({ size: step * 3 + (l ? 0 : 1), paint: () => void this.piece(l, ch, style, step, lined) });
    }
    return out;
  }

  draw(ctx: Ctx, str: string, x: number, y: number, size: number, o: TextOptions = {}): number {
    const { style = 'gold', maxW = 9999, t = 0, wave = 0, age = 9, align = 'center', fix } = o;
    let total = this.width(str, size);
    const pad = size * 0.3;
    if (total + pad > maxW) {
      const k = maxW / (total + pad);
      size *= k;
      total *= k;
    }
    const like = fix ?? size, step = this.stepFor(like), keyed = isKeyed(like, style), lined = like >= 30;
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
    const p = this.piece(layer, ch, style, step, lined, true);
    if (p) ctx.drawImage(p.img, p.sx, p.sy, p.sw, p.sh, p.x, p.y, p.w, p.h);
  }

  /** The box is known from the width of the letter; no pixels are read back. */
  private box(ch: string, layer: number): { x: number; y: number; w: number; h: number } {
    const id = ch + layer;
    let b = this.boxes.get(id);
    if (!b) {
      const adv = this.advance(ch), [side, above, below] = ROOM[layer as 0 | 1 | 2];
      this.boxes.set(id, (b = { x: -(adv * 50 + side), y: -50 - above, w: adv * 100 + 2 * side, h: 100 + above + below }));
    }
    return b;
  }

  /** No room for letters that may never be needed. */
  get full(): boolean {
    return this.bytes > MAX_BYTES - 5e6;
  }
  get bytes(): number {
    return this.atlas.bytes + this.near.bytes + this.logo.bytes;
  }
  get painted(): number {
    return this.atlas.painted + this.near.painted + this.logo.painted;
  }
  get sheets(): Atlas[] {
    return [this.atlas, this.near, this.logo];
  }

  private piece(layer: number, ch: string, style: TextStyle, step: number, lined: boolean, drawn = false): Piece | null {
    const id = ch + style + (lined ? 1 : 0);
    let ks = this.keys.get(id);
    if (!ks) {
      ks = STEPS.flatMap((_, s) => LAYERS.map((name) => `${s}${name}${name === 'dark' ? '' : name === 'key' ? (style === 'white' || style === 'dim' ? 'w' : 'c') : style + (lined ? 1 : 0)}${ch}`));
      this.keys.set(id, ks);
    }
    const key = ks[step * 3 + layer]!;
    // what stays has to be on the sheet that stays, even if the screen has painted it already
    const had = this.atlas.peek(key) ?? this.logo.peek(key) ?? (this.into === 'near' ? this.near.peek(key) : undefined);
    if (had) return had;
    if (drawn && this.budget-- <= 0) return null;
    if (this.bytes > MAX_BYTES) this.near.clear(); // a safety net: the pages stay few
    const sheet = step === STEPS.length - 1 ? this.logo : this[this.into];
    return sheet.get(key, STEPS[step]! / EM, this.box(ch, layer), (g) => {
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
    }, true);
  }
}
