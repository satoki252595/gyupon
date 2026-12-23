/**
 * shouts: everything the game says, ONE thing at a time. More important words replace the ones
 * on screen at once; equal ones wait a moment; small talk is dropped while somebody speaks.
 * The place is chosen when a word appears: the band farthest from where the action is.
 * A shout with a picture is a card: a title, a small drawing of the reason, one line of advice.
 */
import type { FestText, TextStyle } from '../art/text';

type Ctx = CanvasRenderingContext2D;
export interface Shout {
  str: string;
  /** A second, smaller line. */
  sub?: string;
  size: number;
  style: TextStyle;
  /** 1 small talk, 2 result of a loop, 3 event, 4 turning point, 5 the end. */
  prio: number;
  life: number;
  /** Fixed height instead of a free band. */
  y?: number;
  /** Draws the reason around (0,0), about 280 x 46. */
  pic?: (ctx: Ctx, age: number) => void;
  /** Colour of the card's edge. */
  edge?: string;
}
interface Live extends Shout { t: number; y: number }

const LEAST = 0.5; // seconds a word stays even if an equal one waits
const CARD_H = 132;

export class Shouts {
  now: Live | null = null;
  private next: Shout | null = null;
  /** Heights where the action is; set every tick. */
  focus: number[] = [];
  H = 600;
  /** Height taken by a bubble under the strip. */
  lid = 0;

  clear(): void {
    this.now = this.next = null;
  }

  say(s: Shout): void {
    const cur = this.now;
    if (!cur || s.prio > cur.prio || cur.t > cur.life - 0.15) return this.show(s);
    if (s.prio === cur.prio) {
      if (cur.t >= LEAST) return this.show(s);
      if (!this.next || this.next.prio <= s.prio) this.next = s;
    } else if (s.prio >= 3 && (!this.next || this.next.prio < s.prio)) this.next = s;
  }

  /** A new loop begins: cards of the last one step aside. */
  hush(): void {
    const cur = this.now;
    if (cur && cur.prio <= 3 && cur.t > 0.35) cur.life = Math.min(cur.life, cur.t + 0.18);
    if (this.next && this.next.prio < 3) this.next = null;
  }

  update(dt: number): void {
    const cur = this.now;
    if (!cur) return;
    cur.t += dt;
    if (this.next && cur.t >= LEAST && this.next.prio >= cur.prio) this.show(this.next);
    else if (cur.t >= cur.life) {
      this.now = null;
      if (this.next) this.show(this.next);
    }
  }

  private show(s: Shout): void {
    this.next = null;
    const H = this.H;
    const half = s.pic ? CARD_H / 2 : s.size * 0.55;
    const low = s.pic ? half : s.sub ? s.size * 0.6 + 40 : half;
    const bands = [108 + this.lid + half, H * 0.45, H - 20 - low];
    let y = s.y ?? bands[0]!;
    if (s.y === undefined) {
      let best = -1;
      for (const b of bands) {
        const d = Math.min(300, ...this.focus.map((f) => Math.abs(f - b))) + (b === bands[0] ? 50 : 0);
        if (d > best) { best = d; y = b; }
      }
    }
    this.now = { ...s, t: 0, y };
  }

  draw(ctx: Ctx, text: FestText, W: number, time: number, d: number): void {
    const s = this.now;
    if (!s) return;
    const age = s.t + d;
    const out = Math.max(0, Math.min(1, (s.life - age) * 7));
    ctx.globalAlpha = out;
    if (s.pic) {
      const pop = Math.min(1, age / 0.16);
      const k = 0.7 + 0.3 * pop + Math.sin(pop * Math.PI) * 0.1;
      ctx.save();
      ctx.translate(W / 2, s.y);
      ctx.scale(k, k);
      ctx.fillStyle = 'rgba(12,4,34,.35)';
      ctx.beginPath(); ctx.roundRect(-158, -CARD_H / 2 + 6, 316, CARD_H, 28); ctx.fill();
      ctx.fillStyle = 'rgba(43,20,84,.96)';
      ctx.strokeStyle = s.edge ?? '#ffd23f';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-158, -CARD_H / 2, 316, CARD_H, 28); ctx.fill(); ctx.stroke();
      text.draw(ctx, s.str, 0, -39, s.size, { style: s.style, maxW: 292, t: time });
      ctx.save();
      ctx.translate(0, 5);
      s.pic(ctx, age);
      ctx.restore();
      if (s.sub) text.draw(ctx, s.sub, 0, 46, 19, { style: 'white', maxW: 292 });
      ctx.restore();
    } else {
      const wave = s.size > 40 ? 3 : 0;
      text.draw(ctx, s.str, W / 2, s.y, s.size, { style: s.style, age, t: time, wave, maxW: W - 30 });
      if (s.sub) text.draw(ctx, s.sub, W / 2, s.y + s.size * 0.5 + 24, Math.max(24, s.size * 0.5), { style: 'white', age: age - 0.08, t: time, maxW: W - 36 });
    }
    ctx.globalAlpha = 1;
  }
}
