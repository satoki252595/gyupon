/**
 * view: how the world of the rules (375 wide, 540 to 830 high) lies on the canvas, and the
 * painted things that depend on its scale.
 */
import { createBackground, type Background } from '../art/background';
import { createCast, type Cast } from '../art/cast';
import { Fx } from '../art/effects';
import { Guests } from '../art/guests';
import { Pieces } from '../art/pieces';
import { FestText } from '../art/text';
import type { GameRect, Repaints } from '../shell';
import { justPainted } from '../shell/repaint';

export const W = 375;

export interface View {
  /** CSS px per world unit. */
  k: number;
  /** Origin of the world, CSS px. */
  ox: number;
  oy: number;
  /** Height of a new world. */
  H: number;
  /** The whole canvas in world units. */
  fullW: number;
  fullH: number;
}

export function solveView(r: GameRect, keepH?: number): View {
  const top = r.hud.y;
  const bottom = (r.height - r.hud.y - r.hud.height) * 0.6; // the home bar may lie over the last few px
  const avail = r.height - top - bottom;
  const need = keepH ?? 540;
  const k = Math.min(r.width / W, avail / need);
  const H = keepH ?? Math.round(Math.max(540, Math.min(830, avail / k)));
  return { k, ox: (r.width - W * k) / 2, oy: top + Math.max(0, (avail - H * k) / 2) * (keepH ? 1 : 0.4), H, fullW: r.width / k, fullH: r.height / k };
}

export interface Art {
  cast: Cast;
  guests: Guests;
  /** What stands on the board of the night stages. */
  pieces: Pieces;
  text: FestText;
  fx: Fx;
  /** The plaza. */
  bg: Background;
  /** Title, menu and result: a big open sky. */
  far: Background;
}

/** Owns everything painted; paints again only what a new size makes wrong. */
export class Paints {
  art!: Art;
  private scale = 0;
  private bgKey = '';
  private readonly fx = new Fx();
  private readonly repaints: Repaints;

  constructor(repaints: Repaints) {
    this.repaints = repaints;
  }

  fit(v: View, dpr: number, horizon: number): void {
    const scale = v.k * dpr;
    if (Math.abs(scale - this.scale) > 0.01) {
      this.scale = scale;
      const cast = createCast(scale);
      const guests = new Guests(scale);
      const pieces = new Pieces(scale);
      const text = new FestText(scale);
      for (const n of ['cast-small', 'cast-big', 'wear', 'guests', 'pieces', 'text', 'text-near', 'text-logo']) this.repaints.release(n);
      for (const a of [...cast.atlases, guests.atlas, pieces.atlas, ...text.sheets]) this.repaints.adopt(a);
      cast.prewarm();
      guests.prewarm();
      this.art = { ...this.art, cast, guests, pieces, text, fx: this.fx };
      this.bgKey = '';
    }
    const key = `${Math.round(v.fullW)}x${Math.round(v.fullH)}@${scale.toFixed(2)}:${Math.round(horizon)}`;
    if (key === this.bgKey) return;
    this.bgKey = key;
    // a soft picture needs no more than two device px per unit
    const make = (name: string, h: number): Background => {
      this.repaints.release(name);
      const b = createBackground(Math.ceil(v.fullW), Math.ceil(v.fullH), Math.min(scale, 2.2), { horizon: h, name });
      this.repaints.adopt(b);
      justPainted();
      return b;
    };
    this.art.bg?.dispose();
    this.art.far?.dispose();
    this.art.bg = make('bg-plaza', horizon);
    this.art.far = make('bg-far', v.fullH * 0.6);
  }
}
