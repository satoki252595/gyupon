/** How long a new screen ignores taps: the second half of a double tap belongs to the screen before. */
const REST_MS = 350;

/** The buttons of one screen. Freshly shown they take no tap for a moment. */
export class Armed {
  private readonly el: HTMLElement;
  private at = -Infinity;
  private timer = 0;
  constructor(el: HTMLElement) {
    this.el = el;
    // looked at before the button itself, by when the finger tapped and not by when that is handled
    el.addEventListener('click', (e) => { if ((e.timeStamp || performance.now()) - this.at < REST_MS) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  /** The buttons in it are new. */
  rest(): void {
    this.at = performance.now();
    this.mark(true);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.mark(false), REST_MS);
  }
  /** For readers (and scripts): they are there, but not yet. */
  private mark(on: boolean): void {
    for (const b of this.el.querySelectorAll('button')) if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  }
}
