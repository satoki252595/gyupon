/**
 * prepaint: paints letters a few milliseconds per frame, before they are needed, so that no word
 * has to be painted in the middle of a game. The words of every game are painted at the title and
 * stay; the words of one screen (`scene`) are painted when it comes near and thrown away with it,
 * which keeps the letters of 27 stages, the map and the book from standing in memory together.
 */
import type { FestText, Job } from '../art/text';
import type { Word } from './words';

export class Prepaint {
  private base: Job[] = [];
  private near: Job[] = [];
  private text: FestText | null = null;
  private epoch = -1;
  private nearEpoch = -1;
  private key = '';
  private words: Word[] = [];
  /** Letters there was no room for: must stay 0. */
  dropped = 0;
  private readonly always: () => Word[];

  constructor(always: () => Word[]) {
    this.always = always;
  }

  /** Every letter is there. */
  get ready(): boolean {
    const { text } = this;
    return !!text && this.epoch === text.atlas.epoch && this.nearEpoch === text.near.epoch && !this.base.length && !this.near.length;
  }

  /** The letters that stay are there. */
  get kept(): boolean {
    return !!this.text && this.epoch === this.text.atlas.epoch && !this.base.length;
  }

  /** The screen that comes next. The same key again changes nothing. */
  scene(text: FestText, key: string, words: () => Word[]): void {
    if (key === this.key) return;
    this.key = key;
    this.words = words();
    text.near.clear();
  }
  /** More words for the running scene. */
  more(words: Word[]): void {
    this.words = this.words.concat(words);
    if (this.text) this.near.unshift(...this.jobs(this.text, words).reverse());
  }

  private jobs(text: FestText, words: Word[]): Job[] {
    return words.flatMap((w) => text.jobs(w.str, w.size, w.style, w.maxW, w.to));
  }

  /**
   * At most about `ms` of work and `most` letters. The clock alone does not tell: a browser only
   * notes down what is painted and does it when the page is first shown, all at once, in the middle
   * of a game. So a corner of each fresh page is shown on `ctx` right away, to be drawn over.
   * New letters after a change of size or a lost canvas start again.
   */
  run(text: FestText, ms: number, ctx?: CanvasRenderingContext2D, most = 16): void {
    if (text !== this.text || text.atlas.epoch !== this.epoch) {
      this.epoch = text.atlas.epoch;
      this.base = this.jobs(text, this.always()).sort((a, b) => a.size - b.size); // the last ones come first: big letters cost most
    }
    if (text !== this.text || text.near.epoch !== this.nearEpoch) {
      this.nearEpoch = text.near.epoch;
      this.near = this.jobs(text, this.words).reverse(); // in the order of the list: first what is said first
    }
    this.text = text;
    if (!this.base.length && !this.near.length) return;
    if (text.full) { this.dropped += this.base.length + this.near.length; this.base = []; this.near = []; return; }
    const end = performance.now() + ms;
    for (let n = 0; n < most && performance.now() < end; ) {
      const first = this.base.length > 0, job = first ? this.base.pop() : this.near.pop();
      if (!job) break;
      const was = text.painted;
      text.into = first ? 'atlas' : 'near';
      job.paint();
      if (text.painted !== was) n++; // what is there already costs nothing
    }
    text.into = 'near';
    if (ctx) for (const s of text.sheets) for (const c of s.fresh()) ctx.drawImage(c, 0, 0, 2, 2, 0, 0, 2, 2);
  }
}
