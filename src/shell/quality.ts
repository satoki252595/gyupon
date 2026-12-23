/**
 * quality: dynamic resolution, never changed while somebody plays. A picture that goes soft in the
 * middle of a game is worse than a dropped frame, so the governor only ASKS for the lower step
 * during play (`wanted`); the app puts it in force on the next menu or result with `reset()`.
 *
 * It asks after two bad windows of two seconds in a row: 95th percentile over 22 ms and mean over
 * 20 ms. A healthy phone shows 17 to 19 ms with single long frames, which must not count.
 *
 * If the lower step is no faster than the first one, the pixels were not the problem (low-power
 * mode caps Safari at 30 fps, or the CPU is the limit): the full resolution comes back and stays,
 * so the game is not blurry for nothing.
 */

const MEAN_LIMIT_MS = 20;
/** A longer frame is a hitch (a file arrived, a pause), not a slow phone. */
const HITCH_MS = 50;
export const DPR_STEPS = [2, 1.5] as const;

export interface QualityOptions {
  steps?: readonly number[];
  limitMs?: number;
  windowMs?: number;
  /** Bad windows in a row before it asks. */
  patience?: number;
  /** Called when another resolution is wished for; it is in force after `reset()`. */
  onAsk?: (dpr: number) => void;
}

export class QualityGovernor {
  readonly steps: readonly number[];
  /** Index into `steps` in force now; 0 = full resolution. */
  level = 0;
  /** The step to use from the next safe screen on. */
  wanted = 0;
  /** True once lower resolution was shown not to help. */
  gaveUp = false;
  private readonly limitMs: number;
  private readonly windowMs: number;
  private readonly patience: number;
  private readonly onAsk: (dpr: number) => void;
  private durs: number[] = [];
  private total = 0;
  private bad = 0;
  private firstP95 = 0;

  constructor(opts: QualityOptions = {}) {
    this.steps = opts.steps ?? DPR_STEPS;
    this.limitMs = opts.limitMs ?? 22;
    this.windowMs = opts.windowMs ?? 2000;
    this.patience = opts.patience ?? 2;
    this.onAsk = opts.onAsk ?? (() => undefined);
  }

  /** The phone has trouble: draw less that nobody would miss. Works at once, unlike `wanted`. */
  get slow(): boolean {
    return this.wanted > 0 || this.gaveUp;
  }

  /** Feed every frame while the game is running (not while paused or hidden). */
  frame(dtMs: number): void {
    if (this.gaveUp || this.wanted !== this.level || !(dtMs > 0)) return;
    if (dtMs > HITCH_MS) return this.gap();
    this.durs.push(dtMs);
    this.total += dtMs;
    if (this.total < this.windowMs) return;
    const p95 = this.p95();
    if (p95 <= this.limitMs || this.total / this.durs.length <= MEAN_LIMIT_MS) {
      this.bad = 0;
      while (this.durs.length && this.total - (this.durs[0] as number) >= this.windowMs * 0.95) {
        this.total -= this.durs.shift() as number;
      }
      return;
    }
    const n = this.bad + 1;
    this.gap();
    if (n < this.patience) {
      this.bad = n;
      return;
    }
    if (this.level === 0) this.firstP95 = p95;
    if (this.level < this.steps.length - 1) this.ask(this.level + 1);
    else if (p95 > this.firstP95 * 0.93) {
      this.gaveUp = true;
      this.ask(0);
    }
  }

  /** Start measuring again (after a pause, a hitch or a change of screen). */
  gap(): void {
    this.durs = [];
    this.total = 0;
    this.bad = 0;
  }

  /** A safe screen opened: measure afresh from here on, and use the returned resolution. */
  reset(): number {
    this.gap();
    this.level = this.wanted;
    return this.steps[this.level] as number;
  }

  private p95(): number {
    const s = [...this.durs].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)] as number;
  }

  private ask(level: number): void {
    this.wanted = level;
    this.onAsk(this.steps[level] as number);
  }
}
