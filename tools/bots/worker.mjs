// One process of the bot runner: gets { policy, stage, first, count }, answers with the metrics.
import { HEIGHTS, playOne } from '../../src/sim/bots.ts';
import { play as playNight } from '../../src/sim/stage-players.ts';
import * as habits from '../../tests/design/lazy.mjs';

/** The tester's lazy habits (as delivered by the design), with the settings that scored best. */
const LAZY = { anyn: [[4], 1200], sweep: [[70], 300], oddpoke: [[20], 600], shiny: [[60], 300], band: [[35], 1200], wait: [[0], 600] };
function lazy(name, stage, seed) {
  const [p, speed] = LAZY[name];
  const r = habits.run(name, p, speed, seed, ['run', 's1', 's2', 's3'][stage % 10], 375, HEIGHTS[Math.floor(stage / 10)]);
  return { score: r.score, win: r.win, dead: r.dead, pops: r.pops };
}

/** A night stage: "n2_5:740" is the stage and the height of the world. */
function night(policy, stage, seed) {
  const [id, H] = stage.split(':');
  const r = playNight(id, Number(H), policy, seed);
  return { win: r.win, seconds: r.t, used: r.used, pops: r.pops, left: r.left };
}

process.on('message', ({ policy, stage, first, count }) => {
  process.send(Array.from({ length: count }, (_, i) => (typeof stage === 'string' ? night(policy, stage, first + i) : policy.startsWith('lazy_') ? lazy(policy.slice(5), stage, first + i) : playOne(policy, stage, first + i))));
});
