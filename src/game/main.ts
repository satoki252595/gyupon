/**
 * main: title, menu, game and result, and what goes on between them (saving, sound, buttons,
 * input). The rules live in src/sim, the picture of a running game in play.ts.
 */
import manifest from '../audio/manifest.json';
import { bootGame, GAME, type App, type AudioManifest, type FrameInfo, type Game, type GameRect, type LocalPoint, type PointerHandlers } from '../shell';
import { makeBot } from '../sim/players';
import { makeBot as makeStageBot } from '../sim/stage-players';
import { CORE_ID, createGame, goalLeft, RANKS, type Command, type Mode, type StageMode, type State } from '../sim/rules';
import { dayKey, daySeed, parseDay, twistOf, type Day } from '../sim/daily';
import { credit, ITEMS, nextItem, settle } from './dex';
import { findLoop } from './find';
import { fmt } from './hud';
import { Play, type Host } from './play';
import { Path } from './path';
import { packState, saveOptions, unpackState, type SaveData } from './save';
import { Prepaint } from './prepaint';
import * as screens from './screens';
import { isSnow, lentOn } from './season';
import { Rehearsal } from './rehearse';
import { Share } from './share';
import { Sounds } from './sound';
import { after, helpRopes, isStage, PASS_AFTER, STAGE_ORDER, starsOf, starSum } from './stages';
import { Paints, solveView, W, type View } from './view';
import { artOf } from '../art/pieces';
import { baseWords, dexWords, festivalWords, mapWords, pieceWords, SHOUTS, stageWords } from './words';
import { Zukan } from './zukan';

type Screen = 'title' | 'menu' | 'map' | 'dex' | 'play' | 'result';
/** `__dbg` numbers of the modes. */
const MODES: Mode[] = ['run', 's1', 's2', 's3', 'tut', ...STAGE_ORDER.slice(3)];

/** The day on the player's calendar. For scripts `?dbg=1&day=2026-12-24` says another one. */
function today(): Day {
  const q = new URLSearchParams(location.search), d = new Date();
  return (q.get('dbg') === '1' && parseDay(q.get('day'))) || [d.getFullYear(), d.getMonth() + 1, d.getDate()];
}

const isNight = (m: Mode): boolean => /^n\d/.test(m);

class Gyupon implements Game {
  private readonly app: App<SaveData>;
  private readonly paints: Paints;
  private readonly sounds: Sounds;
  private readonly prepaint = new Prepaint(baseWords);
  private readonly ui: screens.Buttons;
  private readonly path: Path;
  private readonly zukan: Zukan;
  private readonly share: Share;
  private readonly rehearsal: Rehearsal;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly host: Host;
  private rect!: GameRect;
  private view!: View;
  private screen: Screen = 'title';
  private play: Play | null = null;
  private last: Mode = 'run';
  /** Set while the festival of a day is played: the day it began on. */
  private day: Day | null = null;
  private info: screens.ResultInfo = { best: 0, newBest: false, earned: [], next: null, wear: [] };
  private age = 0;
  /** Seconds until the screen changes by itself. */
  private later: { t: number; f: () => void } | null = null;
  /** Seconds until the title track comes in on the result. */
  private tune = 0;
  private snow = false;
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
    this.path = new Path(app.viewport.root);
    this.zukan = new Zukan(app.viewport.root);
    this.share = new Share(app.viewport.root, () => { if (this.screen === 'result') this.resultButtons(); });
    this.share.onClosed = () => this.ui.rest();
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
      onCut: (k) => { const { cuts } = this.app.save.data, n = (cuts[k] = (cuts[k] ?? 0) + 1); this.app.save.write(); return n; },
      duck: (d) => app.audio.music.duck(d),
      onTaught: () => {
        this.taught();
        this.later = { t: 1.5, f: () => this.begin('run') };
      },
      snow: () => this.snow,
      onOver: (s) => this.finish(s),
      beat: () => (app.audio.music.sounding === 'festival' ? app.audio.now() * (126 / 60) : null),
    };
    this.rehearsal = new Rehearsal(this.host, () => !this.app.save.data.taught);
    // the back gesture of a browser pauses instead of leaving
    addEventListener('popstate', () => {
      if (this.screen === 'title') return;
      history.pushState(null, '');
      if (this.share.close()) return;
      if (this.screen === 'play') app.pause();
      else if (this.screen === 'dex') this.leaveDex();
      else this.menu();
    });
  }

  // ------------------------------------------------------------ screens
  /** Have the letters of what comes next painted; those of the last screen go. */
  private near(m: Mode | 'map' | 'dex'): void {
    const d = this.app.save.data, { text } = this.paints.art;
    if (m === 'map') this.prepaint.scene(text, m, mapWords);
    else if (m === 'dex') this.prepaint.scene(text, m, dexWords);
    else if (isStage(m)) { const r = d.stages[m]; this.prepaint.scene(text, m, () => stageWords(m, d.cards, !!(r?.met || r?.stars), helpRopes(r?.lost), !d.seen.streak)); }
    else this.prepaint.scene(text, 'festival', () => festivalWords(d.cards, d.taught, !(d.seen.rope && d.seen.streak && d.seen.store)).concat(pieceWords((twistOf(today()).cfg.pieces ?? []).map((p) => p.t))));
  }
  private go(to: Screen): void {
    this.screen = to;
    this.later = null;
    this.tune = 0;
    this.age = 0;
    this.wipe = this.calm ? 9 : 0;
    this.ui.hide();
    this.path.hide();
    if (this.screen !== 'dex') this.zukan.hide();
    if (to === 'play' || to === 'menu') { this.share.clear(); this.paints.art.cast.wardrobe.atlas.clear(); }
    this.app.pauseButton.show(to === 'play');
    this.app.soundButton.show(to !== 'play');
    if (to === 'play') { this.app.quality.gap(); this.paints.art.text.logo.clear(); }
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
    settle(d.dex); // nothing earned waits, whatever a save brought
    this.play = null;
    this.go('menu');
    this.fit();
    this.near('run');
    this.titleTrack();
    const open = d.open && d.open.core === CORE_ID ? d.open.s : null;
    const stars = starSum(d);
    const toggle = (key: 'music' | 'effects', label: string) => ({
      label: `${label} ${d[key] ? 'あり' : 'なし'}`, cls: 'gy-plain', pressed: d[key],
      onTap: () => {
        d[key] = !d[key];
        this.app.audio.setMusicMuted(!d.music);
        this.app.audio.setSfxMuted(!d.effects);
        this.app.save.write();
        this.menuButtons(true);
      },
    });
    // whoever is new finds one big button, until the first festival is over
    const fresh = d.runs === 0, wear = d.dex.fresh.length > 0;
    this.menuButtons = (still = false) => {
      const day = today(); // it may be another one when the page comes back
      this.ui.show([
        ...(open ? [[{ label: 'つづきから', cls: 'gy-big', onTap: () => this.tapped(() => this.resumeOpen()) }]] : []),
        [{ label: 'まつりへ いく！', cls: open ? 'gy-blue' : 'gy-big', onTap: () => this.tapped(() => this.begin('run')) }],
        ...(fresh ? [] : [
          open ? [] : [{ label: 'きょうの まつり', aria: `きょうの まつり ${twistOf(day).name} はんこ ${d.daily.stamps}こ`, cls: 'gy-day', onTap: () => this.tapped(() => this.beginDay()), html: `<span>きょうの まつり <i>はんこ ${d.daily.stamps}こ</i></span><b>${twistOf(day).name}</b><small>${d.daily.last === dayKey(day) ? `きょうの さいこう ${fmt(d.daily.best)}` : twistOf(day).line}</small>` }],
          [
            { label: 'みちゆき', aria: `みちゆき ほし ${stars}`, cls: `gy-blue gy-way${!stars && !wear ? ' gy-new' : ''}`, onTap: () => this.tapped(() => this.map()), html: `みちゆき <b>★${stars}</b>` },
            { label: 'ずかん', aria: `ずかん ${d.dex.got.length} / ${ITEMS.length}`, cls: `gy-blue gy-way${wear ? ' gy-new' : ''}`, onTap: () => this.tapped(() => this.dex(null, () => this.menu())), html: `ずかん <b>${d.dex.got.length}/${ITEMS.length}</b>` },
          ],
          [{ label: 'れんしゅう', cls: 'gy-plain', onTap: () => this.tapped(() => this.begin('tut')) }, toggle('music', 'おんがく'), toggle('effects', 'おと')],
        ]),
      ], still);
      this.measure();
    };
    this.menuButtons();
  }
  private menuButtons: (still?: boolean) => void = () => undefined;
  /** The presents; `item`: the one to look at first. */
  private dex(item: string | null, back: () => void): void {
    const d = this.app.save.data;
    settle(d.dex);
    this.go('dex');
    this.fit();
    this.titleTrack(); // the result may have been left before its music came in
    this.near('dex');
    this.leaveDex = () => { this.sounds.play('tap'); back(); };
    this.zukan.show(d.dex, this.view, item, () => this.leaveDex(), (on) => { this.app.audio.unlock(); this.sounds.play(on ? 'join' : 'tick'); this.app.save.write(); });
    d.dex.fresh = [];
    this.app.save.write();
  }
  private titleTrack(): void {
    this.app.audio.music.play('title');
    this.app.audio.music.setIntensity(0);
  }
  private leaveDex: () => void = () => undefined;
  /** The way through the stages; `at`: the lantern to look at first. */
  private map(at: StageMode | null = null): void {
    const d = this.app.save.data;
    this.play = null;
    this.go('map');
    this.fit();
    this.near('map');
    this.paints.art.pieces.only([]);
    this.titleTrack();
    this.path.show(d, this.view, at, (m) => this.tapped(() => this.begin(m)));
    const next = this.path.next;
    this.ui.show([[
      { label: 'メニュー', cls: 'gy-plain gy-back', onTap: () => this.tapped(() => this.menu()) },
      ...(next ? [{ label: 'すすむ！', cls: 'gy-big', onTap: () => this.tapped(() => this.begin(next)) }] : []),
    ]]);
  }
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

  /** 「きょうの まつり」: the same seed all day, and one small twist. */
  private beginDay(): void {
    const day = today();
    this.begin('run', daySeed(day), day);
  }
  private begin(mode: Mode, seed = (Date.now() ^ (this.seeded++ * 7919)) & 0xffffff, day: Day | null = null): void {
    const v = solveView(this.rect);
    const s = createGame(seed, mode, { W, H: v.H, ...(day ? { cfg: twistOf(day).cfg } : {}), fresh: !day && this.app.save.data.runs === 0 });
    this.day = day;
    if (!isStage(mode)) return this.enter(s);
    // who lost here a few times gets more ropes; they do not count for the stars
    const r = (this.app.save.data.stages[mode] ??= { stars: 0, best: 0 });
    s.bonus = helpRopes(r.lost);
    s.loopsLeft += s.bonus;
    this.near(mode);
    this.enter(s);
    this.play!.welcome(mode, !r.met && !r.stars, () => { r.met = true; this.app.save.write(); });
  }

  private enter(s: State): void {
    this.last = s.mode;
    this.go('play');
    this.view = solveView(this.rect, s.H);
    this.paintAll();
    this.near(s.mode);
    this.paints.art.pieces.only(artOf(s.cfg.pieces));
    this.play = new Play(s, this.host);
    this.app.save.data.open = null;
    this.app.audio.music.play('festival');
    this.app.audio.music.setIntensity(0);
    this.app.loop.rewindVisual();
    this.app.loop.redraw();
    if (s.mode === 'run' && s.step === 0) this.play.shouts.say({ ...SHOUTS.start, ...(this.day ? { over: twistOf(this.day).name } : {}), prio: 2, life: this.day ? 1.3 : 0.9, y: s.H * 0.4 });
    if (s.mode === 'tut') this.ui.show([[{ label: 'スキップ', cls: 'gy-plain gy-skip', onTap: () => this.tapped(() => { this.taught(); this.begin('run'); }) }]]);
  }

  private resumeOpen(): void {
    const o = this.app.save.data.open;
    if (!o) return;
    this.day = parseDay(o.day);
    this.enter(unpackState(o.s, o.day));
  }

  private taught(): void {
    this.app.save.data.taught = true;
    this.app.save.write();
  }

  private finish(s: State): void {
    const d = this.app.save.data;
    const day = this.day && dayKey(this.day), daily = d.daily, earned = credit(d.dex, s, (this.day ?? today())[1], this.play?.gold);
    this.info = { best: d.best, newBest: false, way: this.play?.way ?? 1, earned, next: nextItem(d.dex), wear: d.dex.wear, snow: this.snow };
    if (this.day && day) {
      // a day has its own best, which never counts as the best of all
      if (daily.day !== day) Object.assign(daily, { day, best: 0 });
      this.info.best = daily.best;
      this.info.newBest = s.score > daily.best;
      daily.best = Math.max(daily.best, s.score);
      const stamped = daily.last !== day;
      if (stamped) { daily.stamps++; daily.last = day; }
      this.info.day = { name: twistOf(this.day).name, stamps: daily.stamps, stamped };
      d.runs++;
    } else if (s.mode === 'run') {
      this.info.newBest = s.score > d.best;
      d.best = Math.max(d.best, s.score);
      d.runs++;
    } else {
      const was = d.stages[s.mode] ?? { stars: 0, best: 0 };
      d.stages[s.mode] = { ...was, stars: Math.max(was.stars, starsOf(s)), best: Math.max(was.best, s.score), lost: s.win ? 0 : (was.lost ?? 0) + 1 };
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
    if (s.mode === 'run') {
      const at = this.day ?? today(), rank = RANKS.filter(([n]) => s.score >= n).at(-1)![1];
      this.share.prepare({ date: `${at[1]}がつ${at[2]}にち${this.day ? ` ・ ${twistOf(this.day).name}` : ''}`, score: fmt(s.score), rank, line: `ぽん ${s.pops}ひき ・ なかま ${s.joins}` }, () => this.paints.art, { w: this.view.fullW, h: this.view.fullH });
    }
    this.resultButtons();
  }
  /** Back from the presents: the same result, without its show. */
  private backToResult(): void {
    this.go('result');
    this.fit();
    this.age = 60;
    this.titleTrack();
    this.resultButtons();
    this.ui.rest();
  }
  private resultButtons(): void {
    const s = this.play?.s;
    if (!s) return;
    const d = this.app.save.data, stage = isStage(s.mode) ? s.mode : null, next = stage && after(stage);
    const to = (label: string, cls: string, f: () => void) => ({ label, cls, onTap: () => this.tapped(f) });
    const again = (label: string, cls: string) => to(label, cls, () => (this.day ? this.beginDay() : this.begin(s.mode)));
    const map = to('みちゆき', 'gy-blue', () => this.map(stage && s.win ? next : stage));
    // six losses open the next stage as well: nobody stays outside
    const passed = next && !s.win && (d.stages[stage!]?.lost ?? 0) >= PASS_AFTER;
    this.ui.show([
      s.win && next ? [to('つぎへ', 'gy-big', () => this.begin(next))] : [again('もういっかい！', 'gy-big')],
      !stage ? [to('きせかえ', 'gy-blue gy-third', () => this.toDex()), { label: 'みせる', cls: 'gy-blue gy-third', off: !this.share.ready, onTap: () => this.share.open() }, to('メニュー', 'gy-blue gy-third', () => this.menu())]
        : s.win && next ? [map, again('もういっかい', 'gy-blue')]
        : passed ? [map, to('つぎへ すすむ', 'gy-blue', () => this.begin(next))]
        : [to('メニュー', 'gy-blue', () => this.menu()), map],
    ], this.age > 1);
    this.measure();
  }
  private toDex(): void {
    this.dex(this.info.earned[0]?.id ?? null, () => this.backToResult());
  }

  // ------------------------------------------------------------ the shell calls
  resize(rect: GameRect): void {
    this.rect = rect;
    this.fit();
    if (this.screen === 'title') this.near('run');
    if (!this.ui.el.hidden) this.measure();
  }
  /** A running game keeps its world; only its place on the screen changes. */
  private fit(): void {
    this.view = solveView(this.rect, this.screen === 'play' ? this.play?.s.H : undefined);
    this.paintAll();
    this.path.fit(this.view);
    this.zukan.fit(this.view);
  }
  private paintAll(): void {
    this.paints.fit(this.view, this.rect.pixelWidth / this.rect.width, this.view.oy / this.view.k + 104);
    this.paints.art.cast.wear = this.app.save.data.dex.wear;
    this.paints.art.cast.lent = lentOn(today());
    this.snow = isSnow(today());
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
    } else if (this.screen === 'result') {
      this.paints.art.fx.update(dt);
      if (this.info.earned.length && this.age >= 0.75 && this.age - dt < 0.75) this.sounds.play('store');
    }
  }

  /** Keep the running game, so that a closed tab does not lose it. */
  private snapshot(): void {
    this.snapT = 0;
    const s = this.play?.s;
    if (this.screen !== 'play' || !s || s.mode === 'tut' || s.phase === 'over' || s.step < 60) return;
    this.app.save.data.open = { core: CORE_ID, s: packState(s), ...(this.day ? { day: dayKey(this.day) } : {}) };
    this.app.save.write();
  }

  render(alpha: number, info: FrameInfo): void {
    const ctx = this.app.viewport.ctx;
    if (!ctx || !this.rect) return;
    const px = this.rect.pixelWidth / this.rect.width;
    const a = this.paints.art;
    a.fx.thrift = this.app.quality.slow ? 0.6 : 1;
    // letters are painted while nobody plays; a very quick starter gets the rest in small bites
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    const calm = this.screen !== 'play' || this.age < 0.7, over = this.play?.s.phase === 'over';
    this.prepaint.run(a.text, calm ? 4 : over ? 3 : 1, ctx, calm ? 8 : over ? 6 : 3);
    a.pieces.work(ctx, 2);
    a.text.budget = this.screen === 'play' || info.paused ? Infinity : 6;
    if (this.screen === 'play' && this.play) this.play.draw(ctx, this.view, px, alpha, info);
    else {
      const k = this.view.k * px, d = this.app.save.data;
      if (this.screen !== 'result' && this.prepaint.kept) this.rehearsal.run(ctx, a, this.view, px);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.globalAlpha = 1;
      if (this.screen === 'title') screens.drawTitle(ctx, a, this.view, info.visualTime + 1, d.best, this.snow);
      else if (this.screen === 'menu') screens.drawMenu(ctx, a, this.view, this.age + alpha * info.timeScale / 60 + 1, d.best, this.free, this.snow);
      else if (this.screen === 'dex') this.zukan.draw(ctx, a, this.view, this.age + (alpha * info.timeScale) / 60 + 1);
      else if (this.screen === 'map') this.path.draw(ctx, a, this.view, this.age + (alpha * info.timeScale) / 60 + 1);
      else if (this.play) {
        screens.drawResult(ctx, a, this.view, this.play.s, this.info, this.age, this.free);
        if (this.age > 1.2) this.share.work();
      }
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
    tap: (p) => {
      const c = this.info.card, { x, y } = this.toWorld(p), sx = x + this.view.ox / this.view.k, sy = y + this.view.oy / this.view.k;
      if (this.screen === 'result' && c && this.age > 0.9 && sx >= c.x && sx <= c.x + c.w && sy >= c.y && sy <= c.y + c.h) this.tapped(() => this.toDex());
      else this.lift();
    },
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
    if (this.screen === 'menu') this.menuButtons();
    else this.ui.rest();
  }
  pauseActions(): { label: string; onTap: () => void; sure?: string }[] {
    if (this.screen !== 'play') return [];
    return [
      { label: 'やりなおす', sure: 'ほんとうに？', onTap: () => (this.day ? this.beginDay() : this.begin(this.last)) },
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
    const { fx, cast, text, guests, pieces } = this.paints.art;
    return {
      screen: this.screen, core: CORE_ID, best: d.best, taught: d.taught, good: d.good, runs: d.runs, open: !!d.open, stages: d.stages, day: this.day && dayKey(this.day), dex: d.dex, daily: d.daily, shareReady: this.share.ready, gift: this.info.card ?? null,
      view: this.view, sparks: fx.count(), prepainted: this.prepaint.ready, dropped: this.prepaint.dropped, rehearsed: this.rehearsal.done, letters: text.painted, letterBytes: text.bytes, sheets: Object.fromEntries([...cast.atlases, ...text.sheets, guests.atlas, pieces.atlas].map((x) => [x.name, +(x.bytes / 1e6).toFixed(1)])), paintBytes: [...cast.atlases, ...text.sheets, guests.atlas, pieces.atlas].reduce((n, x) => n + x.bytes, 0),
      ...(s ? {
        goldAt: this.play!.goldT, golden: this.play!.goldId, mode: s.mode, t: s.t, step: s.step, phase: s.phase, win: s.win, score: s.score, pops: s.pops, herd: s.walkers.length, flyers: s.flyers.length, fever: s.fever,
        ropes: s.ropes, loopsLeft: s.loopsLeft, streak: s.streak, fevers: s.fevers, lamps: s.lamps, shown: Math.round(this.play!.hud.shown), paying: this.play!.hud.pays.length, stageRopes: s.bonus ?? 0, counting: this.play!.hud.counting, card: !!this.play!.shouts.now?.pic, sayAt: this.play!.shouts.span, seen: d.seen, cards: d.cards, hello: this.play!.hud.hello?.part ?? null, helping: this.play!.helping, finaleMult: s.finaleMult, level: s.level, bestMult: s.bestMult, lesson: s.lesson, goalLeft: goalLeft(s), drawing: s.drawing,
        giant: s.giant && { x: s.giant.x, y: s.giant.y, c: s.giant.c }, bell: s.bell && { x: s.bell.x, y: s.bell.y, c: s.bell.c }, H: s.H,
        saying: this.play!.shouts.now?.str ?? null, walkers: s.walkers.map((w) => ({ id: w.id, c: w.c, x: w.x, y: w.y })),
      } : {}),
    };
  }
  readonly debug = {
    /** Plays by itself at human speed: 'human', 'planner', 'random', 'idle' ... ; no name stops it. */
    bot: (name?: string) => {
      if (!this.play) return false;
      const b = name ? (isNight(this.play.s.mode) ? makeStageBot : makeBot)(name, this.play.s.seed * 7 + 3) : null;
      this.play.bot = b ? (s) => b.tick(s) as Command[] : null;
      return true;
    },
    screen: (name: Screen) => {
      if (name === 'menu') this.menu();
      if (name === 'map') this.map();
      if (name === 'dex') this.dex(null, () => this.menu());
      return this.screen;
    },
    /** The festival of today, or of `day=` in the address. */
    daily: () => this.beginDay(),
    /** The picture to show, when it is ready. */
    shared: () => this.share.picture,
    /** Fill the air: about `n` more particles. */
    load: (n = 300) => { const { fx } = this.paints.art; fx.confetti(W, n / 3); for (let i = 0; i < n / 50; i++) fx.burst(60 + i * 45, 120 + i * 60, i, 1.1); return fx.count(); },
    /** Change the running state directly: finaleT, fever, score ... for pictures of rare moments. */
    poke: (patch: Partial<State>) => void (this.play && Object.assign(this.play.s, patch)),
    raw: () => this.play?.s,
    /** What each piece of the board takes, measured: for BOXES in pieces.ts. */
    boxes: () => this.paints.art.pieces.measure(),
    /** Letters painted so far, to see which came too late. */
    letters: () => this.paints.art.text.sheets.flatMap((s) => s.keys()),
    /** Paint all letters now, in one fixed order: where they lie on their page moves edges by a hair. */
    settle: () => { const { text } = this.paints.art; text.sheets.forEach((s) => s.clear()); this.prepaint.run(text, Infinity); },
    /** Points of a loop that gives this result now: 'shot', 'giant', 'bank', 'tie', 'crowd', 'bunch', 'tickle', 'finale'. */
    find: (what: string) => (this.play ? findLoop(this.play.s, what) : null),
    data: (patch?: Partial<SaveData>) => { if (patch) { Object.assign(this.app.save.data, patch); this.app.save.write(); } return this.app.save.data; },
  };
}

document.title = GAME.title;
bootGame<SaveData>({
  audio: manifest as unknown as AudioManifest,
  track: 'title',
  early: ['tap', 'pop', 'launch', 'launchbig'],
  save: saveOptions,
  context: '2d',
  maxAspect: 375 / 540,
  titleText: false,
  ownEdges: true,
  create: (app) => new Gyupon(app),
});
