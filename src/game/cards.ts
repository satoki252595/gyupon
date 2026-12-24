/**
 * cards: a thing explains itself with a full card once in the life of a save. A card counts as told
 * only when it has stood on the screen long enough to be read; one that was pushed away comes again,
 * but not a third time when it was the player who drew on over it twice.
 * Between two cards there is always a rest. Every other time one short line on a plate, or nothing.
 */
import type { Shout, Shouts } from './shouts';
import type { CardKey, Told } from './words';

/** Seconds of rest after a card that was read, and after any card at all. */
const AFTER_READ = 10, AFTER_ANY = 5;
/** So often a new stroke may push a card away; then it is taken as told. */
const CUTS = 2;

export class Cards {
  private readonly shouts: Shouts;
  private readonly told: () => Told;
  private readonly onTold: (k: CardKey) => void;
  /** One more cut of this card; returns how many there were. */
  private readonly onCut: (key: string) => number;
  private time = 0;
  private readAt = -99;
  private seenAt = -99;

  constructor(shouts: Shouts, told: () => Told, onTold: (k: CardKey) => void, onCut: (key: string) => number) {
    this.shouts = shouts;
    this.told = told;
    this.onTold = onTold;
    this.onCut = onCut;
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
  /** Show the card `key`; `done` when it need not come again. */
  show(key: string, card: Shout, done: () => void): void {
    this.shouts.say({ ...card, onRead: () => { this.readAt = this.time; done(); }, onCut: () => { if (this.onCut(key) >= CUTS) done(); } });
  }
  explain(key: CardKey, card: () => Shout, plate: Shout | null): void {
    if (!this.isTold(key) && this.free) this.show(key, card(), () => this.onTold(key));
    else if (plate) this.shouts.say(plate);
  }
}
