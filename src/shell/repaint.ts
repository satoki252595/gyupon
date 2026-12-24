/**
 * repaint: canvases that can paint themselves again.
 *
 * WebKit can drop the content of 2D canvases (its GPU process dies when audio starts with no
 * audio device, or under memory pressure): sprite atlases and textures then go blank or black.
 * So every canvas used as a texture is made through `paintedCanvas()`, which keeps its paint
 * function and a PROBE pixel the painter always inks. Reading one pixel makes a phone wait for its
 * graphics chip (about 1.7 ms in iOS Safari), so at most ONE is read in a frame: `look()` goes round
 * all canvases, one per frame, at fixed times after the moments that can drop them; while playing
 * one after the other is read all the time, slowly. `check()` reads all at once: only for moments
 * nobody sees, like the return from the background behind the resume screen.
 * A read also makes the browser finish all painting that still waits, so nothing is read until
 * `STILL_MS` after the last picture was painted (`justPainted()`): 70 to 125 ms otherwise.
 * Only what is lost is painted and uploaded again.
 *
 *   const atlas = repaints.paintedCanvas('atlas', 1024, 1024, paintAtlas, [32, 32], () => upload());
 *   repaints.look();   // after the start, an audio unlock, coming back, a restored context
 */

export type PaintFn = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void;

/** A texture that looks after itself: it says which canvases it stands on and how to come back. */
export interface SelfHealing {
  name: string;
  /** Each has an opaque pixel in its upper left corner. */
  pages(): readonly HTMLCanvasElement[];
  heal(): void;
  /** Debug: empty it. */
  blank(): void;
}

interface Entry {
  name: string;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  paint: PaintFn;
  probe: readonly [number, number];
  onRepaint: () => void;
  repaints: number;
  lastRepaint: number;
}

/** When to look after a trigger, ms; later when something is still being painted. */
const LOOKS = [1000, 2500, 5000];
/** So long nothing may have been painted before a canvas is read, ms. */
const STILL_MS = 1000;

let painted = -Infinity;
/** Call whenever a picture is painted into a canvas that stays. */
export function justPainted(): void {
  painted = performance.now();
}
const still = (): boolean => performance.now() - painted >= STILL_MS;
/** Repaints of one canvas in a row before it is left alone for `COOL_MS`. */
const CAP = 2;
const COOL_MS = 10_000;
/** Time for one slow round over all canvases, and the longest pause between two reads, ms. */
const ROUND_MS = 5000;
const PAUSE_MS = 250;

export class Repaints {
  /** How many canvases were repaired since the page loaded (telemetry, debug). */
  heals = 0;
  private readonly live = new Map<string, Entry>();
  private readonly own = new Map<string, SelfHealing>();
  private readonly timers = new Set<number>();
  private slow = 0;
  /** Reads still to do in the quick round, one per frame. */
  private quick = 0;
  private frame = 0;
  private at = 0;
  /** Something was lost: usually everything is, so the next reads do not wait for stillness. */
  private hurt = 0;

  /**
   * A canvas of `w` x `h` painted by `paint`. `probe` is a pixel that is opaque once painted.
   * `onRepaint` runs after a repair: upload the texture again (three.js: `tex.needsUpdate = true`).
   */
  paintedCanvas(
    name: string,
    w: number,
    h: number,
    paint: PaintFn,
    probe: readonly [number, number],
    onRepaint: () => void,
  ): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    // willReadFrequently keeps the pixels in CPU memory where the browser honours it: probing is
    // cheap and there is less for the GPU process to lose.
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D is not available');
    const e: Entry = { name, canvas, ctx, paint, probe, onRepaint, repaints: 0, lastRepaint: -Infinity };
    this.live.set(name, e);
    paint(ctx, canvas);
    justPainted();
    return canvas;
  }

  /**
   * Watch a texture that lives on the GPU and is drawn to a 2D canvas every frame (a canvas with
   * `willReadFrequently`, as above, would be uploaded again for every frame).
   */
  adopt(t: SelfHealing): void {
    this.own.set(t.name, t);
  }

  release(name: string): void {
    this.live.delete(name);
    this.own.delete(name);
  }

  /** Go round all canvases at 1, 2.5 and 5 s from now, one per frame. Cheap to call often. */
  look(): void {
    if (this.timers.size > 12) return;
    for (const ms of LOOKS) {
      const t = window.setTimeout(() => {
        this.timers.delete(t);
        this.round();
      }, ms);
      this.timers.add(t);
    }
  }

  /** Also go round slowly all the time (call once when play starts). */
  watch(): void {
    if (this.slow) return;
    const next = (): void => {
      if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; if (this.free) this.one(); });
      this.slow = window.setTimeout(next, Math.min(PAUSE_MS, ROUND_MS / Math.max(1, this.probes().length)));
    };
    next();
  }
  private get free(): boolean {
    return this.hurt > 0 || still();
  }
  private round(): void {
    this.quick = this.probes().length;
    const next = (): void => {
      this.frame = 0;
      if (!this.free) { this.frame = requestAnimationFrame(next); return; } // the round waits, it is not lost
      this.one();
      if (--this.quick > 0) this.frame = requestAnimationFrame(next);
    };
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(next);
  }
  /** Read one pixel, of the canvas whose turn it is, and repair that one. */
  private one(): void {
    const all = this.probes(), p = all[this.at++ % Math.max(1, all.length)];
    this.hurt = Math.max(0, this.hurt - 1);
    if (p?.lost()) { p.heal(); this.hurt = all.length; }
    else p?.fine?.();
  }

  private probes(): { name: string; lost: () => boolean; heal: () => boolean; fine?: () => void }[] {
    return [
      ...[...this.own.values()].flatMap((t) => t.pages().map((c) => ({ name: t.name, lost: () => isEmpty(c), heal: () => this.mend(() => t.heal()) }))),
      ...[...this.live.values()].map((e) => ({ name: e.name, lost: () => isLost(e), heal: () => this.again(e), fine: () => { e.repaints = 0; } })),
    ];
  }
  private mend(f: () => void): boolean {
    try {
      f();
      this.heals++;
      return true;
    } catch {
      return false; // tried again at a later look
    }
  }
  private again(e: Entry): boolean {
    const now = performance.now();
    if (e.repaints >= CAP && now - e.lastRepaint < COOL_MS) return false;
    e.repaints++;
    e.lastRepaint = now;
    return this.mend(() => { clear(e); e.paint(e.ctx, e.canvas); justPainted(); e.onRepaint(); });
  }

  /** Reads all of them at once. */
  lost(): string[] {
    return [...new Set(this.probes().filter((p) => p.lost()).map((p) => p.name))];
  }

  /** Repair at once what is lost now; reads every canvas, so never while somebody plays. */
  check(): string[] {
    const done = new Set<string>();
    for (const p of this.probes()) if (!done.has(p.name)) { if (p.lost()) { if (p.heal()) done.add(p.name); } else p.fine?.(); }
    return [...done];
  }

  /** After a restored WebGL context: every texture must be uploaded again, lost or not. */
  uploadAll(): void {
    this.check();
    for (const e of this.live.values()) e.onRepaint();
  }

  /** Debug: do what WebKit does, empty every canvas and upload the emptiness. */
  blankAll(): number {
    for (const e of this.live.values()) {
      clear(e);
      e.onRepaint();
    }
    for (const t of this.own.values()) t.blank();
    return this.live.size + this.own.size;
  }
}

let eye: CanvasRenderingContext2D | null = null;
/** Is the pixel in the corner gone? Looks through a 1x1 canvas, so the texture stays on the GPU. */
function isEmpty(c: HTMLCanvasElement): boolean {
  if (!c.width) return false; // thrown away on purpose
  eye ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  try {
    eye.clearRect(0, 0, 1, 1);
    eye.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1);
    return eye.getImageData(0, 0, 1, 1).data[3] === 0;
  } catch {
    return false;
  }
}

function isLost(e: Entry): boolean {
  try {
    return e.ctx.getImageData(e.probe[0], e.probe[1], 1, 1).data[3] === 0;
  } catch {
    return false; // cannot be read: unknown, not lost
  }
}

function clear(e: Entry): void {
  e.ctx.setTransform(1, 0, 0, 1, 0, 0);
  e.ctx.globalAlpha = 1;
  e.ctx.globalCompositeOperation = 'source-over';
  e.ctx.clearRect(0, 0, e.canvas.width, e.canvas.height);
}
