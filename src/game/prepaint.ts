/**
 * prepaint: paints letters while a menu is on screen, a few milliseconds per frame, so that no
 * word has to be painted in the middle of a game. Give it more lists as the game learns more.
 */
import type { FestText, Job } from '../art/text';
import type { Word } from './words';

export class Prepaint {
  private jobs: Job[] = [];
  private text: FestText | null = null;
  private epoch = -1;
  /** Letters there was no room for: must stay 0. */
  dropped = 0;
  private readonly words: () => Word[];

  constructor(words: () => Word[]) {
    this.words = words;
  }

  /** Every letter is there. */
  get ready(): boolean {
    return !!this.text && this.epoch === this.text.atlas.epoch && !this.jobs.length;
  }

  /**
   * At most about `ms` of work and `most` letters. The clock alone does not tell: a browser only
   * notes down what is painted and does it when the page is first shown, all at once, in the middle
   * of a game. So a corner of each fresh page is shown on `ctx` right away, to be drawn over.
   * New letters after a change of size or a lost canvas start again.
   */
  run(text: FestText, ms: number, ctx?: CanvasRenderingContext2D, most = 16): void {
    if (text !== this.text || text.atlas.epoch !== this.epoch) {
      this.text = text;
      this.epoch = text.atlas.epoch;
      this.jobs = this.words().flatMap((w) => text.jobs(w.str, w.size, w.style, w.maxW, w.to)).sort((a, b) => a.size - b.size); // the last ones come first: big letters cost most
    }
    if (text.full && this.jobs.length) { this.dropped += this.jobs.length; this.jobs = []; }
    const end = performance.now() + ms;
    if (!this.jobs.length) return;
    for (let n = 0; this.jobs.length && n < most && performance.now() < end; n++) this.jobs.pop()!.paint();
    if (ctx) for (const c of text.atlas.fresh()) ctx.drawImage(c, 0, 0, 2, 2, 0, 0, 2, 2);
  }
}
