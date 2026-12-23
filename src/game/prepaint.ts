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
  private readonly words: () => Word[];

  constructor(words: () => Word[]) {
    this.words = words;
  }

  /** Every letter is there. */
  get ready(): boolean {
    return !!this.text && this.epoch === this.text.atlas.epoch && !this.jobs.length;
  }

  /** At most about `ms` of work. New letters after a change of size or a lost canvas start again. */
  run(text: FestText, ms: number): void {
    if (text !== this.text || text.atlas.epoch !== this.epoch) {
      this.text = text;
      this.epoch = text.atlas.epoch;
      this.jobs = this.words().flatMap((w) => text.jobs(w.str, w.size, w.style, w.maxW, w.to)).sort((a, b) => a.size - b.size); // the last ones come first: big letters cost most
    }
    if (text.full) this.jobs = [];
    const end = performance.now() + ms;
    while (this.jobs.length && performance.now() < end) this.jobs.pop()!.paint();
  }
}
