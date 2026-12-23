/** sound: every effect name of the game in one list (a unit test holds it against the manifest). */
import type { ShellAudio } from '../shell';
import type { PlayOptions } from '../shell/sfx';

export const SOUNDS = [
  'tap', 'tick', 'squeeze', 'launch', 'launchbig', 'pop', 'join', 'bank', 'alljoin', 'bunch', 'bonk', 'tickle', 'stuck', 'smash', 'bell',
  'gianthit', 'giantgo', 'rise', 'event', 'parade', 'fever', 'store', 'finalestart', 'finale', 'win', 'lose', 'norope', 'streak',
] as const;
export type Sound = (typeof SOUNDS)[number];

export class Sounds {
  private readonly audio: ShellAudio;
  constructor(audio: ShellAudio) {
    this.audio = audio;
  }
  play(name: Sound, o?: PlayOptions): void {
    try { this.audio.sfx.play(name, o); } catch { /* TODO until the files exist */ }
  }
}
