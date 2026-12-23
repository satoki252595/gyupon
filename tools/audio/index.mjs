// What this game's sound consists of. build.mjs, check.mjs and proof.mjs read it.
import * as festival from './tracks/festival.mjs';
import * as title from './tracks/title.mjs';
export { effects } from './sfx.mjs';

export const tracks = { title, festival };

/** Rising chains climb this scale (semitones): the D minor pentatonic of the music. */
export const chainScale = [0, 3, 5, 7, 10];
