/**
 * shouts: everything the game says, ONE thing at a time. More important words replace the ones
 * on screen at once; equal ones wait a moment; small talk is dropped while somebody speaks.
 * The place is chosen when a word appears: the band farthest from where the action is.
 * A shout with a picture is a card: a title, a small drawing of the reason, one line of advice.
 */
import type { FestText, TextStyle } from '../art/text';
import { CARD_SUB, CARD_W, NAME_SIZE, subSize } from './words';

type Ctx = CanvasRenderingContext2D;
export interface Shout {
  str: string;
  /** A second, smaller line. */
  sub?: string;
  /** A small line above it. */
  over?: string;
  size: number;
  style: TextStyle;
  /** 1 small talk, 2 result of a loop, 3 event, 4 turning point, 5 the end. */
  prio: number;
  life: number;
  /** Fixed height instead of a free band. */
  y?: number;
  /** Height and radius of the thing it speaks of: it is never laid over that. */
  keep?: readonly [y: number, r: number];
  /** Draws the reason around (0,0), about 280 x 46. */
  pic?: (ctx: Ctx, age: number) => void;
  /** One short line on a small plate. */
  plate?: boolean;
  /** Colour of the edge of a card or plate. */
  edge?: string;
  /** Called once, when it has been on the screen long enough to be read. */
  onRead?: () => void;
  /** Called when a new stroke pushed it away before that. */
  onCut?: () => void;
}
interface Live extends Shout { t: number; y: number; hushed?: boolean }

const halfOf = (s: Shout): number => (s.pic ? CARD_H / 2 : s.plate ? s.size * 0.5 + 12 : s.size * 0.55);
const lowOf = (s: Shout): number => (s.sub && !s.pic ? s.size * 0.6 + 40 : halfOf(s));
/** Seconds until somebody has read a card. */
const READ = 1;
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
    this.leave();
    this.now = this.next = null;
  }

  /** Top and bottom of what is on screen now, or null. */
  get span(): [number, number] | null {
    const s = this.now;
    return s && [s.y - halfOf(s), s.y + lowOf(s)];
  }

  say(s: Shout): void {
    if (this.lid && s.prio <= 1) return; // small talk waits for the bubble to go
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
    if (cur && cur.prio <= 3 && cur.t > 0.35) { cur.life = Math.min(cur.life, cur.t + 0.18); cur.hushed = true; }
    if (this.next && this.next.prio < 3) this.next = null;
  }

  update(dt: number): void {
    const cur = this.now;
    if (!cur) return;
    cur.t += dt;
    if (cur.onRead && cur.t >= READ) { const f = cur.onRead; delete cur.onRead; f(); }
    if (this.next && cur.t >= LEAST && this.next.prio >= cur.prio) this.show(this.next);
    else if (cur.t >= cur.life) {
      this.leave();
      this.now = null;
      if (this.next) this.show(this.next);
    }
  }

  /** The one on the screen goes. */
  private leave(): void {
    const cur = this.now;
    if (cur?.hushed && cur.onRead) cur.onCut?.(); // onRead is still there: it was not read
  }

  private show(s: Shout): void {
    this.leave();
    this.next = null;
    const H = this.H;
    const half = halfOf(s), low = lowOf(s);
    const top = 108 + this.lid + half;
    let bands = [top, H * 0.45, H - 20 - low];
    if (s.keep) {
      if (this.lid) bands = bands.map((b) => Math.max(top, b)); // as below
      const [at, r] = s.keep, room = (b: number): number => Math.abs(b - at) - half - r, free = bands.filter((b) => room(b) >= 0);
      bands = free.length ? free : [bands.reduce((p, b) => (room(b) > room(p) ? b : p))];
    }
    let y = s.y ?? bands[0]!;
    if (s.y === undefined) {
      let best = -1;
      for (const b of bands) {
        const d = Math.min(300, ...this.focus.map((f) => Math.abs(f - b))) + (b === top ? 50 : 0);
        if (d > best) { best = d; y = b; }
      }
    }
    if (this.lid) y = Math.max(y, 108 + this.lid + half);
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
      text.draw(ctx, s.str, 0, -39, s.size, { style: s.style, maxW: CARD_W, t: time });
      ctx.save();
      ctx.translate(0, 5);
      s.pic(ctx, age);
      ctx.restore();
      if (s.sub) text.draw(ctx, s.sub, 0, 46, CARD_SUB, { style: 'white', maxW: CARD_W });
      ctx.restore();
    } else if (s.plate) {
      const pop = Math.min(1, age / 0.12), k = 0.75 + 0.25 * pop + Math.sin(pop * Math.PI) * 0.1;
      const w = text.half(s.str, s.size, W - 60) + 16, h = s.size * 0.5 + 9;
      ctx.save();
      ctx.translate(W / 2, s.y);
      ctx.scale(k, k);
      ctx.fillStyle = 'rgba(43,20,84,.92)';
      ctx.strokeStyle = s.edge ?? '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-w, -h, w * 2, h * 2, h); ctx.fill(); ctx.stroke();
      text.draw(ctx, s.str, 0, 1, s.size, { style: s.style, maxW: W - 60, t: time });
      ctx.restore();
    } else {
      const wave = s.size > 40 ? 3 : 0;
      text.draw(ctx, s.str, W / 2, s.y, s.size, { style: s.style, age, t: time, wave, maxW: W - 30 });
      if (s.over) text.draw(ctx, s.over, W / 2, s.y - s.size * 0.5 - 22, NAME_SIZE, { style: 'white', age, t: time, maxW: W - 60 });
      if (s.sub) text.draw(ctx, s.sub, W / 2, s.y + s.size * 0.5 + 24, subSize(s.size), { style: 'white', age: age - 0.08, t: time, maxW: W - 36 });
    }
    ctx.globalAlpha = 1;
  }
}
