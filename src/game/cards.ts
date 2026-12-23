/**
 * cards: a thing explains itself with a full card once in the life of a save. A card counts as told
 * only when it has stood on the screen long enough to be read; one that was pushed away comes again.
 * Between two cards there is always a rest. Every other time one short line on a plate, or nothing.
 */
import type { Shout, Shouts } from './shouts';
import type { CardKey, Told } from './words';

/** Seconds of rest after a card that was read, and after any card at all. */
const AFTER_READ = 10, AFTER_ANY = 5;

export class Cards {
  private readonly shouts: Shouts;
  private readonly told: () => Told;
  private readonly onTold: (k: CardKey) => void;
  private time = 0;
  private readAt = -99;
  private seenAt = -99;

  constructor(shouts: Shouts, told: () => Told, onTold: (k: CardKey) => void) {
    this.shouts = shouts;
    this.told = told;
    this.onTold = onTold;
  }
  /** After the shouts have moved on. */
  update(dt: number): void {
    this.time += dt;
    if (this.shouts.now?.pic) this.seenAt = this.time;
  }
  /** May a card be shown now? */
  get free(): boolean {
    return this.time - this.readAt >= AFTER_READ && this.time - this.seenAt >= AFTER_ANY;
  }
  isTold(k: CardKey): boolean {
    return !!this.told()[k];
  }
  /** Show a card; `onRead` when it was on the screen for long enough. */
  show(card: Shout, onRead: () => void): void {
    this.shouts.say({ ...card, onRead: () => { this.readAt = this.time; onRead(); } });
  }
  explain(key: CardKey, card: () => Shout, plate: Shout | null): void {
    if (!this.isTold(key) && this.free) this.show(card(), () => this.onTold(key));
    else if (plate) this.shouts.say(plate);
  }
}
