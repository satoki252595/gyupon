/**
 * main: title, menu, game and result, and what goes on between them (saving, sound, buttons,
 * input). The rules live in src/sim, the picture of a running game in play.ts.
 */
import manifest from '../audio/manifest.json';
import { bootGame, GAME, type App, type AudioManifest, type FrameInfo, type Game, type GameRect, type LocalPoint, type PointerHandlers } from '../shell';
import { makeBot } from '../sim/players';
import { CORE_ID, createGame, goalLeft, STAGES, type Command, type Mode, type State } from '../sim/rules';
import { findLoop } from './find';
import { Play, type Host } from './play';
import { packState, saveOptions, starsOf, unpackState, type SaveData } from './save';
import { Prepaint } from './prepaint';
import * as screens from './screens';
import { Sounds } from './sound';
import { Paints, solveView, W, type View } from './view';
import { GOAL_SIZE, gameWords, goalText, SHOUTS } from './words';

type Screen = 'title' | 'menu' | 'play' | 'result';
/** `__dbg` numbers of the modes. */
const MODES: Mode[] = ['run', 's1', 's2', 's3', 'tut'];
const NEXT: Partial<Record<Mode, Mode>> = { s1: 's2', s2: 's3' };

class Gyupon implements Game {
  private readonly app: App<SaveData>;
  private readonly paints: Paints;
  private readonly sounds: Sounds;
  private readonly prepaint = new Prepaint(() => gameWords(W));
  private readonly ui: screens.Buttons;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly host: Host;
  private rect!: GameRect;
  private view!: View;
  private screen: Screen = 'title';
  private play: Play | null = null;
  private last: Mode = 'run';
  private info: screens.ResultInfo = { best: 0, newBest: false };
  private age = 0;
  /** Seconds until the screen changes by itself. */
  private later: { t: number; f: () => void } | null = null;
  /** Seconds until the title track comes in on the result. */
  private tune = 0;
  private wipe = 9;
  private free = 200;
  private snapT = 0;
  private seeded = 1;

  constructor(app: App<SaveData>) {
    this.app = app;
    this.paints = new Paints(app.repaints);
    this.sounds = new Sounds(app.audio);
    screens.installStyle();
    this.ui = new screens.Buttons(app.viewport.root);
    const d = app.save.data;
    app.audio.setMusicMuted(!d.music);
    app.audio.setSfxMuted(!d.effects);
    this.host = {
      art: () => this.paints.art,
      sound: (n, o) => this.sounds.play(n, o),
      heat: (x) => app.audio.music.setIntensity(x, { fadeS: x ? 0.35 : 1.2 }),
      calm: this.calm,
      good: () => this.app.save.data.good,
      onGood: () => void this.app.save.data.good++,
      seen: () => this.app.save.data.seen,
      onSeen: (p) => { this.app.save.data.seen[p] = true; this.app.save.write(); },
      told: () => this.app.save.data.cards,
      onTold: (k) => { this.app.save.data.cards[k] = true; this.app.save.write(); },
      duck: (d) => app.audio.music.duck(d),
      onTaught: () => {
        this.taught();
        this.later = { t: 1.5, f: () => this.begin('run') };
      },
      onOver: (s) => this.finish(s),
      beat: () => (app.audio.music.sounding === 'festival' ? app.audio.now() * (126 / 60) : null),
    };
    // the back gesture of a browser pauses instead of leaving
    addEventListener('popstate', () => {
      if (this.screen === 'title') return;
      history.pushState(null, '');
      if (this.screen === 'play') app.pause();
      else this.menu();
    });
  }

  // ------------------------------------------------------------ screens
  private go(to: Screen): void {
    this.screen = to;
    this.later = null;
    this.tune = 0;
    this.age = 0;
    this.wipe = this.calm ? 9 : 0;
    this.ui.hide();
    this.app.pauseButton.show(to === 'play');
    this.app.soundButton.show(to !== 'play');
    if (to === 'play') this.app.quality.gap();
    else this.app.safeScreen();
  }

  onStart(): void {
    history.pushState(null, '');
    this.sounds.play('launch');
    if (this.app.save.data.taught) this.menu();
    else this.begin('tut');
  }

  private menu(): void {
    const d = this.app.save.data;
    this.play = null;
    this.go('menu');
    this.fit();
    this.app.audio.music.play('title');
    this.app.audio.music.setIntensity(0);
    const next = screens.nextStage(d);
    const open = d.open && d.open.core === CORE_ID ? d.open.s : null;
    const stage = (m: 's1' | 's2' | 's3', n: number) => {
      const st = d.stages[m]?.stars ?? 0;
      return {
        label: `その${n}`, aria: `その${n} ${screens.STAGE_TEXT[m]}`, cls: `gy-blue gy-stage${m === next && d.runs > 0 ? ' gy-new' : ''}`, onTap: () => this.tapped(() => this.begin(m)),
        html: `その${n}<small>${screens.STAGE_TEXT[m]}</small><b>${'★'.repeat(st)}${'☆'.repeat(3 - st)}</b>`,
      };
    };
    const toggle = (key: 'music' | 'effects', label: string) => ({
      label: `${label} ${d[key] ? 'あり' : 'なし'}`, cls: 'gy-plain', pressed: d[key],
      onTap: () => {
        d[key] = !d[key];
        this.app.audio.setMusicMuted(!d.music);
        this.app.audio.setSfxMuted(!d.effects);
        this.app.save.write();
        this.menuButtons();
      },
    });
    this.menuButtons = () => {
      this.ui.show([
        ...(open ? [[{ label: 'つづきから', cls: 'gy-big', onTap: () => this.tapped(() => this.resumeOpen()) }]] : []),
        [{ label: 'まつりへ いく！', cls: open ? 'gy-blue' : 'gy-big', onTap: () => this.tapped(() => this.begin('run')) }],
        [stage('s1', 1), stage('s2', 2), stage('s3', 3)],
        [{ label: 'れんしゅう', cls: 'gy-plain', onTap: () => this.tapped(() => this.begin('tut')) }, toggle('music', 'おんがく'), toggle('effects', 'おと')],
      ]);
      this.measure();
    };
    this.menuButtons();
  }
  private menuButtons: () => void = () => undefined;
  /** Height the buttons take, in world units. */
  private measure(): void {
    const rows = [...this.ui.el.children] as HTMLElement[];
    const first = rows[0]?.offsetTop ?? this.rect.height - 200;
    this.free = (this.rect.height - first + 8) / this.view.k;
  }

  private tapped(f: () => void): void {
    this.app.audio.unlock();
    this.sounds.play('launch');
    f();
  }

  private begin(mode: Mode, seed = (Date.now() ^ (this.seeded++ * 7919)) & 0xffffff): void {
    const v = solveView(this.rect);
    this.enter(createGame(seed, mode, { W, H: v.H }));
    if (mode === 'run' || mode === 'tut') return;
    const g = STAGES[mode].goal!;
    this.play!.shouts.say({ str: goalText(g.type, g.n), sub: `なわは ${this.play!.s.loopsLeft}ほん`, size: GOAL_SIZE, style: 'gold', prio: 4, life: 1.5, y: v.H * 0.4 });
  }

  private enter(s: State): void {
    this.last = s.mode;
    this.go('play');
    this.view = solveView(this.rect, s.H);
    this.paintAll();
    this.play = new Play(s, this.host);
    this.app.save.data.open = null;
    this.app.audio.music.play('festival');
    this.app.audio.music.setIntensity(0);
    this.app.loop.rewindVisual();
    this.app.loop.redraw();
    if (s.mode === 'run' && s.step === 0) this.play.shouts.say({ ...SHOUTS.start, prio: 2, life: 0.9, y: s.H * 0.4 });
    if (s.mode === 'tut') this.ui.show([[{ label: 'スキップ', cls: 'gy-plain gy-skip', onTap: () => this.tapped(() => { this.taught(); this.begin('run'); }) }]]);
  }

  private resumeOpen(): void {
    const o = this.app.save.data.open;
    if (o) this.enter(unpackState(o.s));
  }

  private taught(): void {
    this.app.save.data.taught = true;
    this.app.save.write();
  }

  private finish(s: State): void {
    const d = this.app.save.data;
    this.info = { best: d.best, newBest: false };
    if (s.mode === 'run') {
      this.info.newBest = s.score > d.best;
      d.best = Math.max(d.best, s.score);
      d.runs++;
    } else {
      const was = d.stages[s.mode] ?? { stars: 0, best: 0 };
      d.stages[s.mode] = { stars: Math.max(was.stars, starsOf(s)), best: Math.max(was.best, s.score) };
    }
    d.open = null;
    this.app.save.write();
    this.app.telemetry.push({ t: 'over', mode: s.mode, score: s.score, win: s.win, pops: s.pops, shots: s.shots, ties: s.ties, left: goalLeft(s), H: s.H });
    // the points of the finale are counted to the end, and stand for a moment
    const rest = this.play?.hud.inFinale ? this.play.hud.counting + 0.9 : 0;
    this.later = { t: Math.max(rest, s.win ? 0.35 : 0.55), f: () => this.result(s) };
  }

  private result(s: State): void {
    this.go('result');
    const { fx } = this.paints.art;
    fx.reset();
    this.app.audio.music.stop(0.5);
    this.tune = 2.5; // the fanfare has the stage to itself
    this.sounds.play(s.win ? 'win' : 'lose');
    if (s.win && !this.calm) fx.confetti(this.view.fullW, 70);
    const next = s.win ? NEXT[s.mode] : undefined;
    const unseen = screens.nextStage(this.app.save.data);
    this.ui.show([
      next ? [{ label: 'つぎへ', cls: 'gy-big', onTap: () => this.tapped(() => this.begin(next)) }] : [{ label: 'もういっかい！', cls: 'gy-big', onTap: () => this.tapped(() => this.begin(s.mode)) }],
      [
        { label: 'メニュー', cls: 'gy-blue', onTap: () => this.tapped(() => this.menu()) },
        next ? { label: 'もういっかい', cls: 'gy-blue', onTap: () => this.tapped(() => this.begin(s.mode)) }
          : s.mode === 'run' && unseen ? { label: `その${unseen[1]}へ`, cls: 'gy-blue', onTap: () => this.tapped(() => this.begin(unseen)) }
          : { label: 'まつりへ', cls: 'gy-blue', onTap: () => this.tapped(() => this.begin('run')) },
      ],
    ]);
    this.measure();
  }

  // ------------------------------------------------------------ the shell calls
  resize(rect: GameRect): void {
    this.rect = rect;
    this.fit();
    if (!this.ui.el.hidden) this.measure();
  }
  /** A running game keeps its world; only its place on the screen changes. */
  private fit(): void {
    this.view = solveView(this.rect, this.screen === 'play' ? this.play?.s.H : undefined);
    this.paintAll();
  }
  private paintAll(): void {
    this.paints.fit(this.view, this.rect.pixelWidth / this.rect.width, this.view.oy / this.view.k + 104);
  }

  timeScale(now: number): number {
    return this.screen === 'play' && this.play ? this.play.timeScale(now) : 1;
  }

  update(dt: number): void {
    this.age += dt;
    this.wipe += dt;
    if (this.tune > 0 && (this.tune -= dt) <= 0) this.app.audio.music.play('title');
    if (this.later && (this.later.t -= dt) <= 0) {
      const f = this.later.f;
      this.later = null;
      f();
      return;
    }
    if (this.screen === 'play' && this.play) {
      this.play.update(dt);
      this.snapT += dt;
      if (this.snapT > 5) this.snapshot();
    } else if (this.screen === 'result') this.paints.art.fx.update(dt);
  }

  /** Keep the running game, so that a closed tab does not lose it. */
  private snapshot(): void {
    this.snapT = 0;
    const s = this.play?.s;
    if (this.screen !== 'play' || !s || s.mode === 'tut' || s.phase === 'over' || s.step < 60) return;
    this.app.save.data.open = { core: CORE_ID, s: packState(s) };
    this.app.save.write();
  }

  render(alpha: number, info: FrameInfo): void {
    const ctx = this.app.viewport.ctx;
    if (!ctx || !this.rect) return;
    const px = this.rect.pixelWidth / this.rect.width;
    const a = this.paints.art;
    a.fx.thrift = this.app.quality.slow ? 0.6 : 1;
    // letters are painted while nobody plays; a very quick starter gets the rest in small bites
    this.prepaint.run(a.text, this.screen === 'play' ? 1 : 4);
    if (this.screen === 'play' && this.play) this.play.draw(ctx, this.view, px, alpha, info);
    else {
      const k = this.view.k * px, d = this.app.save.data;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.globalAlpha = 1;
      if (this.screen === 'title') screens.drawTitle(ctx, a, this.view, info.visualTime + 1, d.best);
      else if (this.screen === 'menu') screens.drawMenu(ctx, a, this.view, this.age + alpha * info.timeScale / 60 + 1, d.best, this.free);
      else if (this.play) screens.drawResult(ctx, a, this.view, this.play.s, this.info, this.age, this.free);
    }
    if (this.wipe < 0.3) this.iris(ctx, this.wipe / 0.3);
  }

  /** Screens open like a paper lantern. */
  private iris(ctx: CanvasRenderingContext2D, u: number): void {
    const { width: w, height: h } = ctx.canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffcf4a';
    const r = Math.hypot(w, h) * 0.52 * u * u;
    for (const [q, c] of [[r * 1.0, '#1b1440'], [r * 1.25 + 6, '#ff5c7c']] as [number, string][]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.ellipse(w / 2, h / 2, q, q * 1.15, 0, 0, Math.PI * 2, true);
      ctx.fill();
    }
  }

  // ------------------------------------------------------------ input
  private toWorld(p: LocalPoint): { x: number; y: number } {
    return { x: (p.x - this.view.ox) / this.view.k, y: (p.y - this.view.oy) / this.view.k };
  }
  private touch(type: 'down' | 'move', p: LocalPoint): void {
    if (this.screen !== 'play' || !this.play?.busy) return;
    if (type === 'down') this.play.bot = null;
    this.play.act({ type, ...this.toWorld(p) });
  }
  private lift(): void {
    if (this.screen === 'play') this.play?.act({ type: 'up' });
    if (this.app.audio.state !== 'running') this.app.audio.unlock(); // a lifted finger may wake the sound
  }
  readonly pointer: PointerHandlers = {
    down: (p) => this.touch('down', p),
    dragStart: (p) => this.touch('move', p),
    dragMove: (p) => this.touch('move', p),
    dragEnd: () => this.lift(),
    tap: () => this.lift(),
    cancel: () => this.play?.drop(),
  };

  onPause(): void {
    this.play?.drop();
    this.snapshot();
    this.app.soundButton.show(true);
  }
  onResume(): void {
    this.app.soundButton.show(this.screen !== 'play');
    this.app.pauseButton.show(this.screen === 'play');
  }
  pauseActions(): { label: string; onTap: () => void; sure?: string }[] {
    if (this.screen !== 'play') return [];
    return [
      { label: 'やりなおす', sure: 'ほんとうに？', onTap: () => this.begin(this.last) },
      { label: 'メニュー', onTap: () => { this.taught(); this.menu(); } },
    ];
  }
  isSafe(): boolean {
    return this.screen === 'menu';
  }

  // ------------------------------------------------------------ __dbg
  start(seed: number, stage: number): void {
    this.begin(MODES[stage] ?? 'run', seed);
  }
  seed(): number {
    return this.play?.s.seed ?? 0;
  }
  stage(): number {
    return MODES.indexOf(this.last);
  }
  act(cmd: unknown): unknown {
    this.play?.act(cmd as Command);
    return true;
  }
  state(): unknown {
    const s = this.play?.s;
    const d = this.app.save.data;
    const { fx, cast, text, guests } = this.paints.art;
    return {
      screen: this.screen, core: CORE_ID, best: d.best, taught: d.taught, good: d.good, runs: d.runs, open: !!d.open, stages: d.stages,
      view: this.view, sparks: fx.count(), prepainted: this.prepaint.ready, letters: text.atlas.painted, letterBytes: text.atlas.bytes, paintBytes: [...cast.atlases, text.atlas, guests.atlas].reduce((n, x) => n + x.bytes, 0),
      ...(s ? {
        mode: s.mode, t: s.t, step: s.step, phase: s.phase, win: s.win, score: s.score, pops: s.pops, herd: s.walkers.length, flyers: s.flyers.length, fever: s.fever,
        ropes: s.ropes, loopsLeft: s.loopsLeft, streak: s.streak, fevers: s.fevers, lamps: s.lamps, shown: Math.round(this.play!.hud.shown), counting: this.play!.hud.counting, card: !!this.play!.shouts.now?.pic, seen: d.seen, cards: d.cards, hello: this.play!.hud.hello?.part ?? null, helping: this.play!.helping, finaleMult: s.finaleMult, bestMult: s.bestMult, lesson: s.lesson, goalLeft: goalLeft(s), drawing: s.drawing,
        giant: s.giant && { x: s.giant.x, y: s.giant.y, c: s.giant.c }, bell: s.bell && { x: s.bell.x, y: s.bell.y, c: s.bell.c }, H: s.H,
        saying: this.play!.shouts.now?.str ?? null, walkers: s.walkers.map((w) => ({ id: w.id, c: w.c, x: w.x, y: w.y })),
      } : {}),
    };
  }
  readonly debug = {
    /** Plays by itself at human speed: 'human', 'planner', 'random', 'idle' ... ; no name stops it. */
    bot: (name?: string) => {
      if (!this.play) return false;
      const b = name ? makeBot(name, this.play.s.seed * 7 + 3) : null;
      this.play.bot = b ? (s) => b.tick(s) as Command[] : null;
      return true;
    },
    screen: (name: Screen) => {
      if (name === 'menu') this.menu();
      return this.screen;
    },
    /** Fill the air: about `n` more particles. */
    load: (n = 300) => { const { fx } = this.paints.art; fx.confetti(W, n / 3); for (let i = 0; i < n / 50; i++) fx.burst(60 + i * 45, 120 + i * 60, i, 1.1); return fx.count(); },
    /** Change the running state directly: finaleT, fever, score ... for pictures of rare moments. */
    poke: (patch: Partial<State>) => void (this.play && Object.assign(this.play.s, patch)),
    raw: () => this.play?.s,
    /** Letters painted so far, to see which came too late. */
    letters: () => this.paints.art.text.atlas.keys(),
    /** Paint all letters now, in one fixed order: where they lie on their page moves edges by a hair. */
    settle: () => { const { text } = this.paints.art; text.atlas.clear(); this.prepaint.run(text, Infinity); },
    /** Points of a loop that gives this result now: 'shot', 'giant', 'bank', 'tie', 'crowd', 'bunch', 'tickle', 'finale'. */
    find: (what: string) => (this.play ? findLoop(this.play.s, what) : null),
    data: (patch?: Partial<SaveData>) => { if (patch) { Object.assign(this.app.save.data, patch); this.app.save.write(); } return this.app.save.data; },
  };
}

document.title = GAME.title;
bootGame<SaveData>({
  audio: manifest as unknown as AudioManifest,
  track: 'title',
  save: saveOptions,
  context: '2d',
  maxAspect: 375 / 540,
  titleText: false,
  ownEdges: true,
  create: (app) => new Gyupon(app),
});
