/**
 * rehearse: plays the first moments of the game on the real canvas while the title or the menu is
 * about to be drawn over it. What a phone prepares when it sees something for the first time (the
 * programs of its graphics chip, pictures on their way to it, code that was never run) is then done
 * before anybody plays. One short scene per frame.
 */
import { PIECE_ART } from '../art/pieces';
import type { FrameInfo } from '../shell';
import { createGame, step, type Mode, type State } from '../sim/rules';
import { Play, type Host } from './play';
import * as screens from './screens';
import { stagePic } from './stage-pics';
import { STAGE_ORDER } from './stages';
import { W, type Art, type View } from './view';

type Ctx = CanvasRenderingContext2D;
type Scene = (ctx: Ctx, a: Art, v: View, px: number) => void;
const INFO: FrameInfo = { frameMs: 16.7, ticks: 8, tick: 0, paused: false, speed: 1, timeScale: 1, visualTime: 0 };

export class Rehearsal {
  private scenes: Scene[];
  private art: Art | null = null;
  private readonly host: Host;

  /** Will the practice come first? */
  private readonly practice: () => boolean;

  constructor(host: Host, practice: () => boolean) {
    this.practice = practice;
    // nobody hears it, nothing is saved
    const quiet = (): void => undefined;
    this.host = { ...host, sound: quiet, heat: quiet, onGood: quiet, onSeen: quiet, onTold: quiet, duck: quiet, onTaught: quiet, onOver: quiet, good: () => 0, seen: () => ({ rope: true, streak: true, store: true, fever: true }), told: () => ({}), beat: () => null };
    this.scenes = [];
  }

  get done(): boolean {
    return !!this.art && !this.scenes.length;
  }

  /** Before the title or the menu is drawn over it. */
  run(ctx: Ctx, a: Art, v: View, px: number): void {
    if (a.cast !== this.art?.cast) { this.art = a; this.scenes = this.plan(); }
    const scene = this.scenes.shift();
    if (!scene) return;
    ctx.save();
    scene(ctx, a, v, px);
    ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash([]);
    if (!this.scenes.length) a.fx.reset();
  }

  private plan(): Scene[] {
    const out: Scene[] = [];
    if (this.practice()) out.push(...this.show('tut', 46, 8));
    out.push(...this.show('run', 40, 8, (s) => { s.fever = 3; s.feverLen = 5; s.fevers = 1; s.lamps = 3; }));
    // every piece and every card picture once
    out.push((ctx, a) => PIECE_ART.forEach((p, i) => a.pieces.draw(ctx, p, 30 + (i % 7) * 50, 150 + Math.floor(i / 7) * 70, 0.7)));
    for (let i = 0; i < STAGE_ORDER.length; i += 6) out.push((ctx, a) => STAGE_ORDER.slice(i, i + 6).forEach((m, j) => { ctx.save(); ctx.translate(187, 100 + j * 70); stagePic(a, m)(ctx, 1); ctx.restore(); }));
    // the result, won and lost
    for (const win of [true, false]) out.push((ctx, a, v, px) => {
      const s = createGame(3, 'run', { W, H: v.H });
      s.win = win; s.score = 98765;
      ctx.setTransform(v.k * px, 0, 0, v.k * px, 0, 0);
      screens.drawResult(ctx, a, v, s, { best: 120000, newBest: win }, 2, 210);
    });
    return out;
  }

  /** `frames` pictures, `n` steps between them; a loop is drawn on the way. */
  private show(mode: Mode, frames: number, n: number, change?: (s: State) => void): Scene[] {
    let play: Play | null = null;
    return Array.from({ length: frames }, (_, i): Scene => (ctx, _a, v, px) => {
      if (!play) { play = new Play(createGame(5, mode, { W, H: v.H }), this.host); if (change) { for (let k = 0; k < 20; k++) step(play.s); change(play.s); } }
      const P = play.shownHint;
      if (P && i > frames * 0.4 && play.s.shots === 0 && !play.s.drawing) {
        play.act({ type: 'down', x: P[0]![0], y: P[0]![1] });
        for (const [x, y] of P.slice(1)) play.act({ type: 'move', x, y });
      } else if (play.s.drawing && i > frames * 0.55) play.act({ type: 'up' });
      for (let k = 0; k < n; k++) play.update(1 / 60);
      play.draw(ctx, v, px, 0, INFO);
    });
  }
}
