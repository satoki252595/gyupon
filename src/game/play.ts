/**
 * play: one running game. It steps the rules, turns what happened into pictures, sounds, words and
 * camera moves, and draws the plaza. Nothing in here changes the rules.
 */
import { CAST, type Mood } from '../art/cast';
import { drawMult, drawRope, multTier } from '../art/effects';
import { BOSS_ART } from '../art/pieces';
import type { FrameInfo } from '../shell';
import { forecast, type Forecast } from '../sim/forecast';
import { act, DT, hasRope, hullAround, inPoly, lampsNeeded, LESSONS, preview, R, ropeOf, step, T, worth, type Command, type Ev, type Flyer, type Point, type Preview, type StageMode, type State, type Walker } from '../sim/rules';
import { Board } from './board';
import { Cards } from './cards';
import * as guide from './guide';
import { drawHud, HudState, type Part, type Seen } from './hud';
import { Shouts, type Shout } from './shouts';
import { stagePic } from './stage-pics';
import { lineOf, nameOf, tipOf, titleOf } from './stages';
import { drawSnow, goldAt } from './season';
import * as words from './words';
import type { Sound } from './sound';
import { W, type Art, type View } from './view';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const RGB = ['255,106,77', '255,201,61', '111,214,255', '134,240,106'];

/** Long chains go round in the upper notes instead of climbing until it hurts. */
const popStep = (n: number): number => (n <= 7 ? n : 3 + ((n - 3) % 5));

export interface Host {
  art(): Art;
  sound(name: Sound, o?: { step?: number; gain?: number; pan?: number; rate?: number }): void;
  /** 0 calm .. 1 fever. */
  heat(x: number): void;
  /** Reduced motion wanted. */
  calm: boolean;
  /** Good loops this player ever made. */
  good(): number;
  onGood(): void;
  /** Parts of the strip this player has met. */
  seen(): Seen;
  onSeen(p: Part): void;
  /** Cards this player has read. */
  told(): words.Told;
  onTold(k: keyof words.Told): void;
  /** A stroke pushed this card away unread; returns how often that has happened. */
  onCut(key: string): number;
  /** Push the music down for a moment. */
  duck(d: { db: number; holdS: number; releaseS: number }): void;
  onTaught(): void;
  onOver(s: State): void;
  /** Does snow fall today? */
  snow(): boolean;
  /** Audio time in beats, or null without sound: the dance keeps step with the music. */
  beat(): number | null;
}

interface Toss { c: number; x: number; y: number; vx: number; vy: number; rot: number; spin: number; t: number; r: number }
interface Pull { c: number; x: number; y: number; tx: number; ty: number; t: number }
interface Ghost { P: Point[]; good: boolean; t: number; cx: number; cy: number }
interface Trail { c: number; big: boolean; pts: Point[]; t: number; live: boolean }
interface Tag { n: number; x: number; y: number; bump: number; hold: number; from: number }

export class Play {
  readonly s: State;
  readonly shouts = new Shouts();
  private readonly cards: Cards;
  readonly hud: HudState;
  time = 0;
  /** Set by the debug bots: commands before every step. */
  bot: ((s: State) => Command[]) | null = null;
  private readonly host: Host;
  private pv: Preview | null = null;
  private fc: Forecast | null = null;
  private inCount = 0;
  private lastMult = 1;
  private tosses: Toss[] = [];
  private pulls: Pull[] = [];
  private ghosts: Ghost[] = [];
  private readonly trails = new Map<number, Trail>();
  private readonly tags = new Map<number, Tag>();
  private readonly fright = new Map<number, number>();
  private herd: Walker[] = [];
  private popsNow = 0;
  private finalePops = 0;
  // the camera: [zoom, x, y], now and one tick ago
  private cam = { z: 1, x: W / 2, y: 300 };
  private camWas = { z: 1, x: W / 2, y: 300 };
  private shake = 0;
  /** Seconds since the last loop has done its work. */
  private finish = -1;
  private flash = 0;
  /** Real seconds since a fever began: the camera nods. */
  private nod = 9;
  /** Cosmetic clock of the last picture. */
  private seenAt = 0;
  /** No loop worth showing was found: look again after this many seconds. */
  private hintRest = 0;
  private dark = 0;
  /** 0 none, 1 a plain shot near its giant, 2 the big one. */
  private cine = 0;
  private cineAt: Point = [0, 0];
  private stopUntil = 0;
  private slowUntil = 0;
  private slowK = 1;
  private idle = 0;
  private hint: Point[] | null = null;
  private search: guide.Search | null = null;
  private hintT = 0;
  private hintFc: Forecast | null = null;
  /** Creatures inside the shown loop: it follows them. */
  private hintIds: number[] = [];
  /** Loops in a row that brought nothing; from two on a good loop is shown until one works. */
  private misses = 0;
  private ropes: number;
  private readonly board = new Board();
  /** The golden friend of this festival: when it comes, who it is, and whether it went ぽん. */
  readonly goldT: number | null;
  goldId = -1;
  gold = false;
  /** Points already sent to the score. */
  private paid = 0;
  /** How near the goal the stage was after the last shot. */
  private near0 = 0;
  private drums = 0;
  private lastAt: Point = [W / 2, 300];
  private lastLand: Point = [W / 2, 300];

  constructor(s: State, host: Host) {
    this.s = s;
    this.host = host;
    this.goldT = s.mode === 'run' ? goldAt(s.seed) : null;
    this.cards = new Cards(this.shouts, () => host.told(), (k) => host.onTold(k), (k) => host.onCut(k));
    this.hud = new HudState(host.seen(), (p) => host.onSeen(p));
    this.hud.onStored = () => host.sound('store');
    this.hud.onTick = (step) => host.sound('tick', { step, gain: 1.2 });
    this.hud.onPaid = () => host.sound('paid');
    this.ropes = s.ropes;
    this.paid = s.score;
    this.near0 = guide.progressOf(s);
    this.shouts.H = s.H;
    this.cam.y = this.camWas.y = s.H / 2;
    host.art().fx.reset();
    this.hud.reset(s);
  }

  get helping(): boolean {
    return this.misses >= 2;
  }
  get busy(): boolean {
    return this.s.phase !== 'over';
  }

  /** The loop the ghost finger shows now. */
  get shownHint(): Point[] | null {
    return this.hint;
  }
  /** Way of the shrine at the start, for the bar on the result. */
  get way(): number {
    return this.hud.way;
  }
  private intro: { t: number; f: () => void }[] = [];
  /** A stage begins: its name, what it asks for and the ropes; then a help, then its one card. */
  welcome(m: StageMode, first: boolean, onMet: () => void): void {
    const { s } = this;
    this.say({ str: lineOf(m), over: nameOf(m), sub: `なわは ${s.loopsLeft}ほん`, size: words.GOAL_SIZE, style: 'gold', prio: 4, life: 1.7, y: s.H * 0.4 });
    let t = 1.75;
    if (s.bonus) { this.intro.push({ t, f: () => { this.host.sound('store'); this.say({ ...words.SHOUTS.help, sub: `+${s.bonus}ほん`, prio: 4, life: 1.2, y: s.H * 0.4 }); } }); t += 1.25; }
    if (first) this.intro.push({ t, f: () => this.cards.show(m, this.card(titleOf(m), tipOf(m), stagePic(this.host.art(), m), { life: 4.5, prio: 3 }), onMet) });
  }

  // ------------------------------------------------------------ commands
  act(c: Command): void {
    if (c.type === 'down') {
      this.idle = 0;
      if (!this.helping) this.hint = null;
      this.stopUntil = this.slowUntil = 0; // a new stroke never waits for a show
      this.shouts.hush();
      this.inCount = 0;
      this.lastMult = 1;
      if (this.s.phase !== 'over') this.host.sound('tap');
    }
    const { s } = this;
    const dab = c.type === 'up' && s.mode === 'tut' && s.phase === 'play' && s.drawing && !s.spent && s.len < 60;
    act(s, c);
    if (c.type === 'up') this.pv = this.fc = null; // moves are looked at once per tick
    if (dab && !s.flyers.length && !((s.tutWait ?? 0) > 0)) {
      // a tap is no loop: say so, and let the ghost finger show it from the start
      this.say({ ...words.SHOUTS.finger, plate: true, prio: 2, life: 1.4, y: s.H - 84 });
      this.hint = null;
      this.hintRest = 0;
      this.idle = 9;
    }
  }
  /** Let go without closing the loop (the system took the finger, or a pause). */
  drop(): void {
    const p = this.s.pointer;
    if (!this.s.drawing) return;
    act(this.s, { type: 'down', x: p?.[0] ?? 0, y: p?.[1] ?? 0 });
    act(this.s, { type: 'up' });
    this.pv = this.fc = null;
  }

  private look(): void {
    const s = this.s;
    if (!s.drawing || s.spent || !s.path || s.path.length < 3) { this.pv = this.fc = null; return; }
    this.pv = preview(s, s.path);
    this.fc = this.pv.kind === 'shot' ? forecast(s, this.pv) : null;
    const n = this.pv.ids.length;
    if (n > this.inCount) this.host.sound('tick', { step: Math.min(9, n) });
    this.inCount = n;
    if (this.fc) {
      if (this.fc.mult > this.lastMult) this.host.sound('tick', { step: Math.min(12, 3 + Math.round(Math.log2(this.fc.mult))), gain: 1.3 });
      this.lastMult = this.fc.mult;
    }
  }

  /** Factor on the game's clock; `now` is the real clock. */
  timeScale(now: number): number {
    if (now < this.stopUntil) return 0;
    if (this.s.drawing && !this.s.spent) return 1;
    if (this.cine) return this.cine > 1 ? 0.26 : 0.5;
    if (now < this.slowUntil) return this.slowK;
    return 1;
  }
  private stop(ms: number): void {
    if (!this.s.drawing || this.s.spent) this.stopUntil = Math.max(this.stopUntil, performance.now() + ms * (this.host.calm ? 0.5 : 1));
  }
  private slow(k: number, ms: number): void {
    this.slowK = k;
    this.slowUntil = this.stopUntil + 0 > performance.now() ? this.stopUntil + ms : performance.now() + ms;
  }
  private rumble(px: number): void {
    if (!this.host.calm) this.shake = Math.max(this.shake, px);
  }

  // ------------------------------------------------------------ one tick
  update(dt: number): void {
    const { s, host } = this;
    const { fx } = host.art();
    this.time += dt;
    if (this.finish >= 0) this.finish += dt;
    if (this.bot) for (const c of this.bot(s)) this.act(c);
    this.popsNow = 0;
    const phase = s.phase;
    for (const e of step(s)) { this.handle(e); if (e.x !== undefined) this.board.react(s, e); }
    this.board.update(s, dt);
    if (s.drawing && !s.spent) this.look(); else this.pv = this.fc = null;

    if (this.intro.length && this.time >= this.intro[0]!.t) this.intro.shift()!.f();

    // where the action is: words keep away from it
    const f = this.shouts.focus;
    f.length = 0;
    if (s.pointer && s.drawing) f.push(s.pointer[1]);
    for (const q of s.flyers) f.push(q.y);
    for (const q of this.tags.values()) f.push(q.y);
    if (s.ropes < this.ropes) this.hud.rope(this.lastAt[0], this.lastAt[1]);
    this.ropes = s.ropes;
    this.shouts.lid = this.hud.hello ? 40 : 0;
    this.shouts.update(dt);
    this.cards.update(dt);
    this.remind();
    fx.update(dt);
    // a newcomer on the strip waits for cards, for big words, and for words in its own place
    const now = this.shouts.now;
    this.hud.update(s, dt, !!now && (!!now.pic || now.prio >= 3 || this.shouts.span![0] < 150));
    if (this.goldT !== null && !this.gold && s.t >= this.goldT) this.golden();
    this.moveBits(dt);
    this.follow(dt);
    this.film();
    this.help(dt);

    const left = s.cfg.time - s.t;
    const hot = s.fever > 0 || s.phase === 'finale' || (s.mode === 'run' && phase === 'play' && left < 12);
    host.heat(hot ? 1 : s.mode === 'run' ? Math.round((s.lamps / lampsNeeded(s)) * 9) / 10 : 0);
    if ((s.fever > 0 || (s.phase === 'finale' && s.finaleShot)) && Math.floor(this.time * 2.2) !== Math.floor((this.time - dt) * 2.2))
      fx.rocket(fx.rnd(30, W - 30), 130, fx.rnd(-10, 70), Math.floor(fx.rnd(0, 5)), fx.rnd(0.5, 0.9), fx.rnd(0, 1) < 0.25 ? 'heart' : 'ball');
  }

  private moveBits(dt: number): void {
    for (const p of this.tosses) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.rot += p.spin * dt; }
    this.tosses = this.tosses.filter((p) => p.t < 0.55);
    for (const p of this.pulls) p.t += dt;
    this.pulls = this.pulls.filter((p) => p.t < 0.2);
    for (const g of this.ghosts) g.t += dt;
    this.ghosts = this.ghosts.filter((g) => g.t < 0.32);
    for (const [id, t] of this.fright) if (t <= dt) this.fright.delete(id); else this.fright.set(id, t - dt);
    this.shake *= Math.pow(0.002, dt);
  }

  /** Trails, near misses and the one number that rides on the leader. */
  private follow(dt: number): void {
    const { s } = this;
    for (const t of this.trails.values()) t.live = false;
    const lead = new Map<number, Flyer>();
    for (const f of s.flyers) {
      let t = this.trails.get(f.id);
      if (!t) this.trails.set(f.id, (t = { c: f.c, big: f.giant, pts: [], t: 0, live: true }));
      t.live = true;
      t.pts.push([f.x, f.y]);
      if (t.pts.length > (f.giant ? 22 : 14)) t.pts.shift();
      const l = lead.get(f.vol);
      if (!l || (f.giant && !l.giant) || (f.giant === l.giant && f.gen < l.gen)) lead.set(f.vol, f);
      const reach = f.r + (f.giant ? 70 : 34);
      for (const w of s.walkers) if (Math.abs(w.x - f.x) < reach + R && Math.abs(w.y - f.y) < reach + R) this.fright.set(w.id, 0.45);
    }
    for (const [id, t] of this.trails) {
      if (t.live) continue;
      t.pts.splice(0, 2);
      if (t.pts.length < 2) this.trails.delete(id);
    }
    for (const [vol, f] of lead) {
      const v = s.vols[f.vol]!;
      if (v.finale || v.mult <= 1) continue;
      let g = this.tags.get(vol);
      if (!g) this.tags.set(vol, (g = { n: v.mult, x: f.x, y: f.y - 40, bump: 1, hold: 0, from: this.time }));
      if (v.mult !== g.n) { g.n = v.mult; g.bump = 1; }
      const size = 26 + Math.min(30, Math.log2(g.n) * 3.4);
      const half = size * 0.8 + 10;
      const tx = clamp(f.x, half, W - half), up = f.y - f.r - size * 0.8 - 8;
      const ty = up > 118 ? up : f.y + f.r + size * 0.8 + 8;
      const k = 1 - Math.pow(0.0001, dt * 1.4);
      g.x += (tx - g.x) * k;
      g.y += (ty - g.y) * k;
      g.hold = 0;
    }
    for (const [vol, g] of this.tags) {
      g.bump *= Math.pow(0.012, dt);
      if (lead.has(vol)) continue;
      g.hold += dt;
      if (g.hold > (multTier(g.n) >= 2 ? 0.75 : 0.35)) this.tags.delete(vol);
    }
  }

  /** The camera plays director for exactly one thing: a shot that is about to reach its giant. */
  private film(): void {
    const { s, host } = this;
    const was = this.cine;
    this.cine = 0;
    const g = s.giant;
    if (g && s.phase === 'play' && !(s.drawing && !s.spent)) {
      for (const f of s.flyers) {
        if (f.c !== g.c || f.giant || f.stuck) continue;
        const dx = g.x - f.x, dy = g.y - f.y, along = dx * f.dx + dy * f.dy, off = Math.abs(dx * f.dy - dy * f.dx);
        const big = f.banks > 0 || (s.vols[f.vol]?.mult ?? 1) >= 8;
        if (along > 0 && along < Math.min(f.left, big ? 150 : 100) && off < g.r + f.r - 4) { this.cine = big ? 2 : 1; this.cineAt = [(f.x + g.x) / 2, (f.y + g.y) / 2]; }
      }
    }
    if (this.cine && !was) host.sound('rise', { gain: this.cine > 1 ? 1 : 0.6 });
    this.camWas = { ...this.cam };
    const fin = s.phase === 'finale' && s.finaleShot;
    const hold = performance.now() < this.slowUntil && this.slowK < 0.6 && s.phase === 'play';
    const z = host.calm ? 1 : this.cine > 1 ? 1.34 : this.cine ? 1.14 : hold ? 1.18 : fin ? 1.03 : 1;
    const k = this.cine ? 0.22 : 0.085;
    if (this.cine) { this.cam.x += (this.cineAt[0] - this.cam.x) * 0.3; this.cam.y += (this.cineAt[1] - this.cam.y) * 0.3; }
    this.cam.z += (z - this.cam.z) * k;
    const d = this.cine > 1 ? 0.62 : this.cine ? 0.3 : s.drawing && !s.spent && (this.inCount || s.len > 60) ? 0.5 : s.phase === 'finale' && !s.finaleShot ? 0.22 : 0;
    this.dark += (d - this.dark) * 0.2;
  }

  /**
   * The ghost finger: until three good loops were made, for anybody who waits long, and at once
   * after two loops in a row that brought nothing. Then it stays, also under the drawing finger.
   */
  private help(dt: number): void {
    const { s, host } = this;
    const tut = s.mode === 'tut', stay = this.helping && !tut;
    const drawing = s.drawing && !s.spent;
    if (s.phase !== 'play') this.search = null;
    const quiet = (drawing && !stay) || s.flyers.length > 0 || s.phase !== 'play' || (s.tutWait ?? 0) > 0 || !hasRope(s);
    if (quiet) { this.idle = Math.min(this.idle, 0.3); this.hint = null; this.search = null; return; }
    this.idle += dt;
    const need = host.good() < 3;
    const wait = stay ? 0.45 : tut ? 0.5 : s.first && need ? 0.9 : need ? 2.4 : s.shots === 0 ? 4 : 7;
    if (this.idle < wait && !this.hint) return;
    if (!this.hint && (this.hintRest -= dt) > 0) return;
    this.hintT += dt;
    if (!this.hint || (this.hintT > 3.1 && !drawing)) {
      const kept = stay && this.hint;
      if (!kept) {
        if (tut) this.hint = guide.lessonHint(s, LESSONS[s.lesson!]!.loop);
        else {
          // a bite per tick: the whole search at once would cost a frame
          this.search ??= guide.search(s, need);
          const r = this.search.next();
          if (!r.done) { this.hint = null; return; }
          this.search = null;
          this.hint = r.value;
        }
      }
      this.hintT = 0;
      this.hintRest = this.hint ? 0 : 1;
      this.hintFc = null;
      this.hintIds = this.hint ? preview(s, this.hint).ids : [];
    } else if (stay && Math.floor(this.hintT * 6) !== Math.floor((this.hintT - dt) * 6)) {
      // the shown loop walks along with its creatures, as long as it stays a good one
      const who = s.walkers.filter((w) => this.hintIds.includes(w.id));
      const P = who.length === this.hintIds.length ? guide.fromThumb(hullAround(s, who, 22)) : null, pv = P && preview(s, P);
      const fc = pv?.kind === 'shot' ? forecast(s, pv) : null;
      if (P && (pv?.kind === 'bunch' || (fc && guide.helps(s, fc)))) { this.hint = P; if (this.hintFc) this.hintFc = fc; } else if (!drawing) this.hint = null;
    }
    if (this.hint && !this.hintFc && (this.hintT > 1.5 || (stay && this.hintT > 0.8))) this.hintFc = forecast(s, preview(s, this.hint));
  }

  // ------------------------------------------------------------ what happened
  private say(s: Shout): void {
    this.shouts.say(s);
  }
  private card(str: string, sub: string, pic: NonNullable<Shout['pic']>, o: Partial<Shout> = {}): Shout {
    return { str, sub, size: words.CARD_SIZE, style: 'gold', prio: 2, life: this.host.good() < 3 ? 2 : 1.5, pic, ...o };
  }
  /** See cards.ts: a full card once, a short line on a plate after that. */
  private explain(key: words.CardKey, pic: () => NonNullable<Shout['pic']>, o: Partial<Shout> = {}, text: Partial<words.CardText> = {}): void {
    const c = { ...words.CARDS[key], ...text };
    this.cards.explain(key, () => this.card(c.title, c.sub, pic(), { edge: c.edge, ...o }),
      c.short ? { str: c.short, size: words.PLATE_SIZE, style: 'gold', plate: true, prio: 2, ...o, edge: c.edge, life: 0.7 } : null);
  }
  /** A guest whose card has not been read yet explains itself as soon as there is a quiet moment. */
  private remind(): void {
    const { s } = this, { giant, bell } = s;
    if (s.phase !== 'play' || !(giant || bell) || !this.cards.free || this.shouts.now || this.hud.hello || s.drawing || s.flyers.length) return;
    if (giant && !this.cards.isTold('giant') && s.t - giant.born > 1) this.introduce('giant', giant);
    else if (bell && !this.cards.isTold('bell') && s.t - bell.born > 1) this.introduce('bell', bell);
  }
  /** Its card or plate, beside it and never over it. */
  private introduce(kind: 'giant' | 'bell', { c, y, r }: { c: number; y: number; r: number }): void {
    const { s } = this, a = this.host.art(), o: Partial<Shout> = { prio: 3, life: 1.9, keep: [y, r + 4] };
    if (kind === 'giant') this.explain('giant', () => guide.pics.giant(a, c), o, { sub: words.subFor(c) });
    else this.explain('bell', () => guide.pics.bell(a, s.cfg.strictBell ? c : null), o, s.cfg.strictBell ? { sub: words.OWN_BELL } : {});
  }

  private handle(e: Ev): void {
    const { s, host } = this;
    const a = host.art();
    const { fx } = a;
    const pan = e.x === undefined ? 0 : clamp((e.x - W / 2) / 260, -0.7, 0.7);
    switch (e.t) {
      case 'loop': this.loopClosed(e); break;
      case 'squeeze': this.pulls.push({ c: e.c, x: e.x, y: e.y, tx: e.tx, ty: e.ty, t: 0 }); break;
      case 'launch': {
        const big = e.n >= T.bigN;
        this.stop(40 + Math.min(5, e.n) * 9);
        this.rumble(2 + Math.min(5, e.n));
        fx.ring(e.x, e.y, 40 + Math.min(6, e.n) * 7, CAST[e.c]!.b, 0.35, 8);
        fx.rays(e.x, e.y, 34 + e.n * 5, 10, '#fff6c0', 0.24);
        fx.puff(e.x - e.dx * 12, e.y - e.dy * 12, 5, 9);
        host.sound(big ? 'launchbig' : 'launch', { pan });
        break;
      }
      case 'join': {
        const n = Math.round(Math.log2(e.mult));
        fx.star(e.x, e.y, CAST[e.c]!.b, 5, 170, 6);
        fx.heart(e.x, e.y - 8, 2);
        fx.ring(e.x, e.y, 36, CAST[e.c]!.b, 0.3, 6);
        this.stop(e.mult >= 32 ? 45 : 26);
        if (e.mult >= 64) this.rumble(5);
        host.sound('join', { step: Math.min(12, n), pan });
        break;
      }
      case 'bank':
        fx.ring(e.x, e.y, 54, '#8ee8ff', 0.35, 8);
        fx.flashAt(e.x, e.y, 2, 60, 0.3);
        host.sound('bank', { pan });
        if (s.flyers.length < 3) this.say({ ...words.SHOUTS.bank, prio: 1, life: 0.7 });
        break;
      case 'allJoin':
        fx.ring(e.x, e.y, 96, CAST[e.c]!.b, 0.5, 10);
        fx.rays(e.x, e.y, 90, 16, '#fff', 0.35);
        this.stop(110);
        this.rumble(8);
        host.sound('alljoin');
        this.say({ ...words.SHOUTS.all, prio: 2, life: 0.9 });
        break;
      case 'pop': {
        this.popsNow++;
        const fin = s.phase === 'finale';
        if (this.tosses.length < 34) {
          const away = Math.atan2(e.y - this.near(e.x, e.y)[1], e.x - this.near(e.x, e.y)[0]);
          this.tosses.push({ c: e.c, x: e.x, y: e.y, vx: Math.cos(away) * 150, vy: Math.sin(away) * 110 - 190, rot: 0, spin: fx.rnd(-14, 14), t: 0, r: 15 });
        }
        fx.star(e.x, e.y, CAST[e.c]!.b, fin ? 2 : 4, 140, 5);
        if (!fin || this.popsNow < 3) fx.ring(e.x, e.y, 25, '#fff', 0.22, 4);
        if (this.popsNow === 1) fx.puff(e.x, e.y, 3, 7);
        host.sound('pop', { step: popStep(Math.floor((e.chain - 1) / (fin ? 6 : 1.6))), pan, gain: this.popsNow > 2 ? 0.6 : 1 });
        if (fin && ++this.finalePops % 6 === 0) fx.rocket(e.x, e.y, fx.rnd(-20, 90), e.c, fx.rnd(0.7, 1.2), this.finalePops % 18 === 0 ? 'heart' : 'ball');
        this.rumble(1.5);
        break;
      }
      case 'land':
        this.lastLand = [e.x, e.y];
        if (e.r) { fx.ring(e.x, e.y, e.r + 14, CAST[e.c]!.b, 0.35, 6); fx.puff(e.x, e.y, e.r > 50 ? 10 : 4, e.r > 50 ? 16 : 8); }
        break;
      case 'bounce': fx.ring(e.x, e.y, 24, '#dff6ff', 0.22, 4); fx.star(e.x, e.y, '#8ee8ff', 3, 110, 4); host.sound('tick', { step: 1, pan, gain: 0.8 }); break;
      case 'stuck':
        fx.spikes(e.x, e.y, 9);
        host.sound('stuck', { pan });
        this.stop(60);
        this.explain('chestnut', () => guide.pics.chestnut(a));
        break;
      case 'smash':
        fx.spikes(e.x, e.y, 14); fx.rays(e.x, e.y, 60, 12, '#ffe27a');
        this.rumble(8); this.stop(60);
        host.sound('smash', { pan });
        this.say({ ...words.SHOUTS.smash, prio: 2, life: 0.7 });
        break;
      case 'bunch':
        fx.ring(e.x, e.y, 60, CAST[e.c]!.b, 0.35, 8);
        host.sound('bunch', { pan });
        // on a stage a tied bunch costs a rope as well
        if (s.mode !== 'tut') { this.hud.pay(s.score - this.paid, e.x, e.y, s.H); this.paid = s.score; }
        this.say(s.cfg.loops ? { ...words.SHOUTS.bunchCost, prio: 2, life: 0.9 } : { ...words.SHOUTS.bunch, prio: 2, life: 0.7 });
        break;
      case 'tie': case 'crowd': fx.star(e.x, e.y, '#ffe27a', 9, 200, 6); this.rumble(5); host.sound('bonk', { pan }); break;
      case 'tickle': host.sound('tickle', { pan }); break;
      case 'streak':
        this.hud.streak(e.n);
        if (s.mode !== 'run' || s.fever > 0) host.sound('streak', { step: Math.min(8, e.n - 1) }); // in a festival the lanterns sound
        break;
      case 'lamp':
        this.hud.beat('streak');
        if (e.n >= e.need || s.fever > 0) break; // the fever itself speaks
        host.sound('streak', { step: Math.min(8, Math.round((e.n / e.need) * 8)) });
        // one more shot, by lanterns or by four good shots in a row
        if (e.n === e.need - 1 || (s.fevers > 0 && s.streak === T.feverStreak - 1)) this.say({ ...words.SHOUTS.lamp2, prio: s.fevers ? 2 : 3, life: 1.1 });
        else if (e.n === 1 && !s.fevers && !host.told().lamp) this.say({ ...words.SHOUTS.lamp1, prio: 3, life: 1.6, onRead: () => host.onTold('lamp') });
        break;
      case 'streakEnd': this.hud.beat('streak'); break;
      case 'refund': this.hud.refund(); break;
      case 'store': if (s.mode === 'run') this.hud.store(e.gain, this.lastLand[0], this.lastLand[1]); break;
      case 'bell':
        fx.ring(e.x, e.y, 100, '#ffe27a', 0.6, 10); fx.star(e.x, e.y, '#ffe27a', 14, 230, 7); fx.flashAt(e.x, e.y, 1, 110, 0.5);
        this.stop(80); this.rumble(6);
        host.sound('bell', { pan });
        this.say({ ...words.SHOUTS.bell, prio: 2, life: 0.9 });
        break;
      case 'bellMove': this.hud.bellFrom = [e.x, e.y, this.time]; break;
      case 'giantHit':
        host.sound('gianthit', { pan });
        this.rumble(4);
        if (s.giant) { const { c } = s.giant; this.explain('giantHit', () => guide.pics.giant(a, c), {}, { sub: words.subFor(c), edge: CAST[c]!.b }); }
        break;
      case 'giantGo': this.giantGo(e); break;
      case 'fever':
        this.hud.meet('fever');
        if (!host.calm) { this.flash = 0.5; this.nod = 0; }
        this.stop(250);
        this.rumble(9);
        host.sound('fever');
        fx.confetti(W, 60);
        for (let i = 0; i < 5; i++) fx.rocket(40 + i * 74, 150, fx.rnd(10, 80), i, 1, i === 2 ? 'heart' : 'ball', i * 0.09);
        this.hud.beat('level');
        this.say({ ...words.SHOUTS.fever, sub: words.worthLine(worth(s)), prio: 4, life: 1.4 });
        break;
      case 'level':
        this.hud.beat('level');
        if (s.mode !== 'run') this.say({ str: words.worthLine(e.n), size: words.PLATE_SIZE, style: 'gold', plate: true, prio: 1, life: 0.8 }); // in a festival the まつり itself says it
        break;
      case 'spark':
        // the last flyer of a small loop turns into a spark and runs from friend to friend
        fx.ring(e.x, e.y, 60, '#ffe27a', 0.35, 9); fx.rays(e.x, e.y, 60, 12, '#fff6c0', 0.3); fx.star(e.x, e.y, CAST[e.c]!.b, 8, 200, 6);
        host.sound('bank', { pan });
        break;
      case 'event': this.guest(e); break;
      case 'volley': this.volleyDone(e); break;
      case 'balloon':
        fx.ring(e.x, e.y, 62, '#ffe27a', 0.35, 8); fx.star(e.x, e.y, '#fff6dc', 12, 240, 6); fx.puff(e.x, e.y, 6, 9); fx.flashAt(e.x, e.y, 1, 80, 0.3);
        this.stop(60); this.rumble(6); host.sound('balloon', { pan });
        this.say({ ...words.SHOUTS.balloon, prio: 1, life: 0.6 });
        break;
      case 'drum':
        fx.ring(e.x, e.y, 44, '#ffe27a', 0.3, 7); fx.star(e.x, e.y, '#8ee8ff', 5, 170, 5);
        this.stop(24); this.rumble(3); host.sound('drum', { step: Math.min(7, this.drums++), pan });
        if (s.cfg.goal?.type === 'drum') this.say({ ...words.SHOUTS.drum, prio: 1, life: 0.5 });
        break;
      case 'gate':
        fx.ring(e.x, e.y, 56, CAST[e.c]!.b, 0.4, 9); fx.star(e.x, e.y, '#ffe27a', 9, 200, 6); fx.flashAt(e.x, e.y, 1, 70, 0.35);
        this.stop(40); host.sound('gate', { pan });
        this.say({ ...words.SHOUTS.gate, prio: 1, life: 0.6 });
        break;
      case 'gateNo': case 'lanternNo': host.sound('no', { pan, gain: 0.7 }); break;
      case 'lantern':
        fx.ring(e.x, e.y, 60, CAST[e.c]!.b, 0.45, 9); fx.star(e.x, e.y, CAST[e.c]!.b, 12, 210, 6); fx.flashAt(e.x, e.y, e.c, 110, 0.5);
        this.stop(60); host.sound('lantern', { pan });
        this.say({ ...words.SHOUTS.light, prio: 1, life: 0.6 });
        break;
      case 'stir': fx.star(e.x, e.y - 16, '#fff', 5, 120, 5); host.sound('stir', { pan }); break;
      case 'wake':
        fx.ring(e.x, e.y, 62, CAST[e.c]!.b, 0.45, 9); fx.star(e.x, e.y, '#fff6c0', 12, 220, 6); fx.heart(e.x, e.y - 14, 4);
        this.stop(70); host.sound('wake', { pan });
        this.say({ ...words.SHOUTS.wake, prio: 2, life: 0.8 });
        break;
      case 'push':
        fx.puff(e.x, e.y + 24, 7, 10); fx.star(e.x, e.y - 20, '#ffe27a', 6, 150, 5);
        this.stop(40); this.rumble(5); host.sound('push', { pan });
        this.say({ ...words.SHOUTS.push, prio: 1, life: 0.7 });
        break;
      case 'arrive':
        fx.ring(e.x, e.y, 110, '#ffe23f', 0.6, 12); fx.rays(e.x, e.y, 130, 18, '#fff6c0', 0.5); fx.confetti(W, 50);
        this.stop(160); this.rumble(8); host.sound('arrive');
        this.say({ ...words.SHOUTS.arrive, prio: 4, life: 1.1 });
        break;
      case 'bossHit': {
        const last = s.prog.boss >= s.cfg.goal!.n;
        fx.ring(e.x, e.y, last ? 150 : 84, '#ff7cc4', 0.5, 12); fx.rays(e.x, e.y, last ? 170 : 90, 16, '#fff6c0', 0.4); fx.star(e.x, e.y, '#ffe27a', last ? 24 : 12, 260, 7);
        this.stop(last ? 300 : 110); this.rumble(last ? 14 : 8); host.sound('bossHit', { pan });
        if (last) { this.board.fell = 0; if (!host.calm) this.flash = 0.6; }
        this.say({ ...words.SHOUTS.bossHit, prio: 2, life: 0.8 });
        break;
      }
      case 'bossNo':
        fx.star(e.x, e.y, '#c9c2dc', 5, 120, 4); host.sound('no', { pan });
        this.say({ ...words.SHOUTS.bossNo, prio: 1, life: 0.6 });
        break;
      case 'pieceBack': if (e.piece !== 'boss') { fx.puff(e.x, e.y + 8, 5, 8); host.sound('tick', { step: 5, pan, gain: 0.7 }); } break;
      case 'goal':
        host.sound('win');
        if (!host.calm) this.flash = 0.35;
        fx.confetti(W, 70);
        this.say({ ...words.SHOUTS.goal, prio: 5, life: 1 });
        break;
      case 'finaleStart':
        this.pv = this.fc = null;
        this.finalePops = 0;
        if (!host.calm) this.flash = 0.35;
        host.sound('finalestart');
        host.duck({ db: -18, holdS: 1.1, releaseS: 0.2 }); // a breath before the last loop
        this.shouts.clear();
        this.hud.finale();
        break;
      case 'finale': {
        this.shouts.clear();
        this.stop(230);
        this.slow(0.45, 650);
        this.rumble(15);
        if (!host.calm) this.flash = 0.8;
        host.sound('finale');
        fx.rays(e.x, e.y, 210, 26, '#fff6c0', 0.55);
        fx.ring(e.x, e.y, 260, '#ffe23f', 0.7, 18);
        fx.confetti(W, 60);
        for (let i = 0; i < 7; i++) fx.rocket(30 + i * 52, e.y, fx.rnd(0, 110), i, 1.3, (['ball', 'heart', 'star'] as const)[i % 3]!, 0.15 + i * 0.1);
        this.hud.fire();
        break;
      }
      case 'tutMiss': this.say(this.card(words.LESSON_CARDS.miss.title, words.LESSON_CARDS.miss.sub, guide.pics.friends(a, 0), { life: 1.1, y: s.H - 84 })); break;
      case 'lesson':
        this.hint = null; this.idle = 0;
        if (!e.again) host.sound('streak', { step: 3 + e.n });
        break;
      case 'tutDone': host.sound('win'); fx.confetti(W, 70); this.shouts.clear(); this.say({ ...words.SHOUTS.taught, prio: 5, life: 1.6, y: s.H * 0.4 }); host.onTaught(); break;
      case 'over': if (s.mode !== 'tut') host.onOver(s); break;
    }
  }

  private near(x: number, y: number): Point {
    let best: Point = [x, y + 1], d = 1e9;
    for (const f of this.s.flyers) { const q = (f.x - x) ** 2 + (f.y - y) ** 2; if (q < d) { d = q; best = [f.x, f.y]; } }
    return best;
  }

  /** Every loop says what became of it; a failed one with a picture of the reason. */
  private loopClosed(e: Ev): void {
    const { s, host } = this;
    const a = host.art();
    const P = e.poly as Point[];
    let cx = 0, cy = 0;
    for (const p of P) { cx += p[0] / P.length; cy += p[1] / P.length; }
    this.ghosts.push({ P, good: e.kind === 'shot' || e.kind === 'bunch' || e.kind === 'finale', t: 0, cx, cy });
    this.lastAt = [cx, cy];
    if (e.kind !== 'shot' && e.kind !== 'bunch' && e.kind !== 'finale' && e.kind !== 'small') this.misses++;
    const inside = s.walkers.filter((w) => inPoly(w.x, w.y, P));
    const kinds = inside.map((w) => w.c).sort((x, y) => x - y);
    const y = s.mode === 'tut' ? { y: s.H - 84 } : {};
    if (e.kind === 'shot' || e.kind === 'finale') { host.sound('squeeze'); return; }
    if (e.kind === 'none' || e.kind === 'norope') host.sound('norope');
    if (s.mode === 'tut' && (e.kind === 'bunch' || e.kind === 'wrong')) {
      // the practice only takes a mixed loop that throws the right one
      const c = words.LESSON_CARDS[e.kind === 'bunch' ? 'same' : 'wrong'];
      host.sound('tickle');
      this.say(this.card(c.title, c.sub, guide.pics.loop(a), { edge: '#b9a9dd', ...y }));
    } else if (e.kind === 'none') this.explain('none', () => guide.pics.loop(a), y);
    else if (e.kind === 'norope') this.explain('norope', () => guide.pics.rope(a), { life: 1.2 });
    else if (e.kind === 'small') { host.sound('tickle'); this.say({ ...words.SHOUTS.bigger, sub: `${e.total}ひき → ${T.finaleMin}ひき`, prio: 5, life: 1.1 }); }
    else if (e.kind === 'tickle') this.explain('tickle', () => guide.pics.few(a, kinds.slice(0, 2)), y);
    else if (e.kind === 'crowd') this.explain('crowd', () => guide.pics.crowd(a, kinds, s.mode === 'run' ? T.crowdRun : T.crowd), { prio: 3 }, { sub: words.crowdSub(s.mode === 'run') });
    else if (e.kind === 'tie') {
      const set = [...new Set(kinds)];
      this.explain('tie', () => guide.pics.tie(a, set.length ? set : [0, 1], Math.max(1, Math.round(kinds.length / Math.max(1, set.length)))), { prio: 3, ...y });
    }
  }

  private giantGo(e: Ev): void {
    const { host } = this;
    const { fx } = host.art();
    const big = this.cam.z > 1.2 || e.mult >= 32;
    this.stop(big ? 160 : 140);
    this.slow(big ? 0.4 : 0.7, big ? 620 : 260);
    this.rumble(big ? 16 : 9);
    if (!host.calm) this.flash = big ? 0.9 : 0.45;
    fx.rays(e.x, e.y, big ? 230 : 130, big ? 28 : 16, '#fff6c0', 0.6);
    fx.rays(e.x, e.y, big ? 160 : 90, 14, CAST[e.c]!.b, 0.45);
    fx.ring(e.x, e.y, big ? 210 : 130, CAST[e.c]!.b, 0.6, 16);
    fx.star(e.x, e.y, CAST[e.c]!.b, big ? 26 : 14, 320, 9);
    fx.flashAt(e.x, e.y, e.c === 3 ? 3 : e.c, big ? 230 : 130, 0.6);
    if (big) for (let i = 0; i < 4; i++) fx.rocket(50 + i * 92, 170, fx.rnd(10, 80), i, 1.1, i % 2 ? 'star' : 'ball', 0.2 + i * 0.1);
    host.sound('giantgo');
    this.say({ ...words.SHOUTS[big ? 'giantBig' : 'giant'], prio: 4, life: big ? 1.3 : 0.9 });
  }

  private guest(e: Ev): void {
    const { s, host } = this;
    const a = host.art();
    host.sound(e.kind === 'parade' ? 'parade' : 'event');
    const o = { prio: 3, life: 1.9 };
    const at = e.kind === 'giant' ? s.giant : e.kind === 'bell' ? s.bell : s.walkers.find((w) => w.par);
    if (at) this.shouts.focus.push(at.y); // never over the guest itself
    if (e.kind === 'giant') {
      this.rumble(8);
      if (s.giant) { a.fx.puff(s.giant.x, s.giant.y + 30, 10, 16); a.fx.ring(s.giant.x, s.giant.y, 80, '#fff', 0.5, 8); }
      if (s.giant) this.introduce('giant', s.giant);
    } else if (e.kind === 'bell') { if (s.bell) this.introduce('bell', s.bell); }
    else if (e.newcomer >= 0) this.explain('parade', () => guide.pics.parade(a, e.newcomer), o, { title: words.newcomer(e.newcomer), short: words.newcomer(e.newcomer) });
    else this.explain('parade', () => guide.pics.parade(a, s.walkers.find((w) => w.par)?.c ?? 0), o);
  }

  private volleyDone(e: Ev): void {
    const { s, host } = this;
    const { fx } = host.art();
    if (e.finale) {
      this.finish = 0;
      if (!host.calm) this.flash = 0.4;
      fx.confetti(W, 110);
      this.say({ str: `${e.count}ひき！`, sub: 'ぜんぶ ぽーん！', size: 66, style: 'gold', prio: 6, life: 1.6, y: s.H * 0.42 });
      return;
    }
    // the points of the shot fly to the score as one number
    this.hud.pay(s.score - this.paid, this.lastLand[0], this.lastLand[1], s.H);
    this.paid = s.score;
    this.drums = 0;
    const near = guide.progressOf(s), step = near > this.near0 + 0.05;
    this.near0 = near;
    if (e.joins >= 1) host.onGood();
    if (e.joins >= 1 || step) { this.misses = 0; this.hint = null; } else this.misses++;
    if (e.joins >= 1 || step) { /* well done */ } else if (s.mode !== 'tut' && host.good() < 3) this.explain('nopal', () => guide.pics.friends(host.art(), 0), { life: 1.5 });
    if (s.mode === 'tut') return;
    if (e.tier >= 3) { fx.confetti(W, 60); this.rumble(8); this.say({ str: `${e.count}ひき！`, size: 60, style: 'pink', prio: 3, life: 1.1 }); }
    else if (e.tier === 2 && e.count >= 16) this.say({ str: `${e.count}ひき！`, size: 42, style: 'gold', prio: 2, life: 0.8 });
  }

  // ------------------------------------------------------------ drawing
  /** `px`: device px per CSS px. */
  draw(ctx: Ctx, v: View, px: number, alpha: number, info: FrameInfo): void {
    const { s, host } = this;
    const a = host.art();
    const { fx, bg } = a;
    const d = alpha * DT;
    const t = this.time + d;
    const k = v.k * px;
    // what must not stand still in a hit stop runs on the real clock
    const real = clamp(info.visualTime - this.seenAt, 0, 1);
    this.seenAt = info.visualTime;
    this.flash *= Math.pow(0.003, real);
    this.nod += real;
    this.hud.run(s, real);
    const wx = v.ox / v.k, wy = v.oy / v.k;
    const z = (this.camWas.z + (this.cam.z - this.camWas.z) * alpha) * (1 + 0.08 * clamp(this.nod / 0.06, 0, 1) * clamp((0.5 - this.nod) / 0.2, 0, 1));
    const cx = wx + this.camWas.x + (this.cam.x - this.camWas.x) * alpha, cy = wy + this.camWas.y + (this.cam.y - this.camWas.y) * alpha;
    const fever = s.fever > 0 || s.phase === 'finale';

    ctx.setTransform(k * z, 0, 0, k * z, k * cx * (1 - z), k * cy * (1 - z));
    ctx.globalAlpha = 1;
    bg.drawStatic(ctx);
    bg.drawSky(ctx, t);
    ctx.translate(wx, wy);
    fx.drawSky(ctx, d);
    ctx.translate(-wx, -wy);
    bg.drawStrings(ctx, t, fever);
    if (fever) this.hue(ctx, v, t);
    ctx.translate(wx + Math.sin(t * 97) * this.shake, wy + Math.cos(t * 83) * this.shake);

    if (host.snow()) { ctx.translate(-wx, -wy); drawSnow(ctx, v.fullW, v.fullH, t, 0.5); ctx.translate(wx, wy); }
    this.drawGround(ctx, t);
    const stars = this.drawHerd(ctx, v, t, d);
    this.drawFlyers(ctx, t, d);
    fx.drawGround(ctx, d);
    if (this.pv || (s.drawing && !s.spent)) this.drawStroke(ctx, t, stars);
    if (this.hint) this.drawHint(ctx, t);
    if (s.phase === 'finale' && !s.finaleShot && !s.drawing) this.drawFinaleCall(ctx, t);
    this.drawTags(ctx, t, 'front');

    // the words do not zoom
    ctx.setTransform(k, 0, 0, k, k * wx, k * wy);
    ctx.globalAlpha = 1;
    if (this.finish >= 0) this.drawParade(ctx, t, this.finish + d);
    if (s.fever > 0) this.drawRim(ctx, v, t);
    if (this.cam.z < 1.12) drawHud(ctx, a, s, this.hud, t, d);
    this.shouts.draw(ctx, a.text, W, t, d);
    if (this.flash > 0.02) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = Math.min(0.3, this.flash * 0.35); // faces stay visible
      ctx.fillStyle = '#fff4d6';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.globalAlpha = 1;
    }
  }

  /** The plaza wears a pink rim for as long as the fever lasts. */
  private drawRim(ctx: Ctx, v: View, t: number): void {
    const x = -v.ox / v.k, y = 104, beat = this.host.calm ? 0.6 : 0.5 + 0.5 * Math.sin(t * 9);
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.roundRect(x + 4, y, v.fullW - 8, v.fullH - v.oy / v.k - y - 4, 26);
    ctx.globalAlpha = 0.18 + 0.2 * beat; ctx.strokeStyle = '#ff5cb0'; ctx.lineWidth = 16 + 6 * beat; ctx.stroke();
    ctx.globalAlpha = 0.75 + 0.25 * beat; ctx.strokeStyle = '#ff7cc4'; ctx.lineWidth = 6; ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private hue(ctx: Ctx, v: View, t: number): void {
    const { fx } = this.host.art();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.34 + Math.sin(t * 8) * 0.08;
    const s = v.fullW * 1.3;
    ctx.drawImage(fx.glows[4]!, -s * 0.62, v.fullH * 0.45, s, s);
    ctx.drawImage(fx.glows[1]!, v.fullW - s * 0.4, v.fullH * 0.35, s, s);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private drawGround(ctx: Ctx, t: number): void {
    const { s, host } = this;
    const { guests, fx } = host.art();
    this.board.ground(ctx, host.art(), s, t);
    for (const g of this.ghosts) {
      const u = g.t / 0.32, k = g.good ? 1 - Math.min(0.62, u * 1.5) : 1 + u * 0.12;
      drawRope(ctx, g.P.map(([x, y]) => [g.cx + (x - g.cx) * k, g.cy + (y - g.cy) * k] as const), t, { closed: true, mood: g.good ? 'go' : 'no', alpha: 1 - u, width: g.good ? 7 : 5 });
    }
    // a tied bunch is really tied together
    const gangs = new Map<number, Walker[]>();
    for (const w of s.walkers) if (w.bunch) { const l = gangs.get(w.bunch); if (l) l.push(w); else gangs.set(w.bunch, [w]); }
    for (const L of gangs.values()) {
      let x = 0, y = 0, r = 0;
      for (const w of L) { x += w.x / L.length; y += w.y / L.length; }
      for (const w of L) r = Math.max(r, Math.hypot(w.x - x, w.y - y));
      const P: Point[] = [];
      for (let i = 0; i < 20; i++) { const q = (i / 20) * TAU; P.push([x + Math.cos(q) * (r + 19), y + Math.sin(q) * (r + 17)]); }
      ctx.globalAlpha = 0.5; ctx.drawImage(fx.glows[1]!, x - r - 40, y - r - 40, (r + 40) * 2, (r + 40) * 2); ctx.globalAlpha = 1;
      drawRope(ctx, P, t, { closed: true, width: 4, alpha: L[0]!.bunchT < 1.5 && Math.sin(t * 20) > 0 ? 0.4 : 1 });
    }
    for (const q of s.thorns) {
      const age = clamp((s.t - q.born) * 4, 0, 1);
      ctx.fillStyle = 'rgba(20,4,40,.35)'; ctx.beginPath(); ctx.ellipse(q.x, q.y + 15, 14, 5, 0, 0, TAU); ctx.fill();
      guests.draw(ctx, 'chestnut', q.x, q.y - (1 - age) * 90, 0.66, Math.sin(t * 1.6 + q.id) * 0.16);
    }
  }

  /** One friend carries a golden light for a while. Its colour, and what it is worth, stay as they are. */
  private golden(): void {
    const { s, host } = this;
    const w = s.walkers.find((o) => o.id === this.goldId);
    if (w) { this.goldAt = [w.x, w.y]; return; }
    if (this.goldId < 0) {
      if (s.phase !== 'play') return;
      const mid = (o: Walker): number => Math.hypot(o.x - W / 2, o.y - s.H * 0.55) + (o.dizzy > 0 || s.t - o.born < 1 ? 999 : 0);
      const next = s.walkers.reduce<Walker | null>((q, o) => (!q || mid(o) < mid(q) ? o : q), null);
      if (next) { this.goldId = next.id; this.goldAt = [next.x, next.y]; host.sound('lantern'); }
      return;
    }
    this.gold = true;
    const [x, y] = this.goldAt, { fx } = host.art();
    fx.star(x, y, '#ffe23f', 22, 260, 9); fx.ring(x, y, 70, '#ffe23f', 0.5, 8);
    host.sound('store');
    this.say({ ...words.SHOUTS.gold, prio: 3, life: 1.1, y: Math.max(150, y - 50) });
  }
  private goldAt: Point = [0, 0];

  /** Two layers: everybody, then the shade, then those the loop and its path touch. */
  private drawHerd(ctx: Ctx, v: View, t: number, d: number): (() => void) {
    const { s, host, pv, fc } = this;
    const a = host.art();
    const { cast } = a;
    const inside = pv && pv.ids.length ? pv.ids : null;
    const marked = fc ? new Set(fc.marks.map((m) => m.id)) : null;
    const pals = fc ? new Set(fc.marks.filter((m) => m.what === 'pal').map((m) => m.id)) : null;
    const odds = pv?.kind === 'shot' ? pv.odds!.map((o) => o.id) : [];
    const finger = s.drawing ? s.pointer : null;
    const fever = s.fever > 0;
    const beat = host.beat() ?? t * 2.1;
    const herd = this.herd;
    herd.length = 0;
    for (const w of s.walkers) herd.push(w);
    herd.sort((p, q) => p.y - q.y);

    // shadows in one go
    ctx.fillStyle = 'rgba(20,4,40,.32)';
    ctx.beginPath();
    for (const w of herd) { ctx.moveTo(w.x + 13, w.y + 14); ctx.ellipse(w.x, w.y + 14, 13, 4.5, 0, 0, TAU); }
    ctx.fill();
    const one = (w: Walker): void => {
      const born = clamp((s.t - w.born) * 4.5, 0.05, 1);
      let mood: Mood = 'idle', x = w.x + w.vx * d, y = w.y + w.vy * d, sx = 1, sy = 1, rot = 0, r = 16;
      const breath = Math.sin(t * 4.6 + w.id * 1.7) * 0.045;
      sx += breath; sy -= breath;
      const scared = this.fright.get(w.id) ?? 0;
      if (w.dizzy > 0) { mood = 'dizzy'; x += Math.sin(t * 9 + w.id) * 2; rot = Math.sin(t * 7 + w.id) * 0.16; }
      else if (odds.includes(w.id)) {
        // the one that will fly sticks out and trembles
        const q = pv!.dirs![odds.indexOf(w.id)]!;
        mood = 'squish'; r = 22;
        x += q.dx * 7 + Math.sin(t * 61) * 1.5; y += q.dy * 7 + Math.cos(t * 53) * 1.5;
        sx = 0.84 + Math.sin(t * 34) * 0.05; sy = 1.2 - Math.sin(t * 34) * 0.05;
      } else if (inside?.includes(w.id)) {
        if (pv!.kind === 'shot') {
          const o = pv!.odds![0]!, dx = o.x - w.x, dy = o.y - w.y, m = Math.hypot(dx, dy) || 1, lean = 4 + Math.sin(t * 15 + w.id) * 2.5;
          mood = 'lean'; x += (dx / m) * lean; y += (dy / m) * lean; rot = clamp(dx / m, -1, 1) * 0.18;
        } else if (pv!.kind === 'tie' || pv!.kind === 'crowd') { mood = 'angry'; x += Math.sin(t * 44 + w.id) * 1.6; }
        else { mood = 'wow'; y -= 2; }
      } else if (pals?.has(w.id)) { mood = 'fly'; y -= Math.abs(Math.sin(t * 13 + w.id)) * 7; }
      else if (scared > 0) { mood = 'wow'; const h = Math.sin((1 - scared / 0.45) * Math.PI); y -= Math.max(0, h) * 7; sy += 0.1; sx -= 0.06; }
      else if (w.par) { mood = 'fly'; y -= Math.abs(Math.sin(t * 9 + w.id)) * 6; }
      else if (finger && Math.hypot(finger[0] - w.x, finger[1] - w.y) < 52) { mood = 'wow'; const m = Math.hypot(finger[0] - w.x, finger[1] - w.y) || 1; x -= ((finger[0] - w.x) / m) * 3; y -= ((finger[1] - w.y) / m) * 3; sx = 1.07; sy = 0.93; }
      else if (fever || s.phase === 'finale') { const h = Math.abs(Math.sin((beat + (w.id % 2) * 0.5) * Math.PI)); y -= h * 7; rot = (w.id % 2 ? 1 : -1) * 0.12 * Math.sin(beat * Math.PI); mood = w.id % 3 ? 'idle' : 'fly'; sy += (h - 0.5) * 0.1; }
      else if (!host.calm) {
        // small lives: a hop now and then, and a wave that runs over the plaza
        const hop = (t * 0.31 + w.id * 0.618) % 1, ola = (t * 90 - w.x - w.y * 0.35) % 900;
        if (hop < 0.09) y -= Math.sin((hop / 0.09) * Math.PI) * 8;
        else if (ola > 0 && ola < 70) { y -= Math.sin((ola / 70) * Math.PI) * 9; mood = 'wow'; }
        rot = clamp(w.vx / 20, -1, 1) * 0.07;
      }
      if (born < 1) { const b = born * (2 - born) + Math.sin(born * Math.PI) * 0.25; sx *= b; sy *= b; }
      if (w.id === this.goldId && !this.gold) {
        // behind it: its own colour stays what the rules go by
        ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(a.fx.glows[1]!, x - 52, y - 52, 104, 104); ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = '#ffe23f'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y + 1, 23, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#fff6b0'; ctx.beginPath();
        for (let i = 0; i < 5; i++) { const q = t * (host.calm ? 0 : 1.6) + (i / 5) * TAU, px = x + Math.cos(q) * 26, py = y + 1 + Math.sin(q) * 26; for (let j = 0; j < 8; j++) { const e = (j / 8) * TAU, m = j % 2 ? 2 : 6; j ? ctx.lineTo(px + Math.cos(e) * m, py + Math.sin(e) * m) : ctx.moveTo(px + m, py); } ctx.closePath(); }
        ctx.fill();
      }
      if (r > 16) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(a.fx.glows[5]!, x - 46, y - 46, 92, 92); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y + 1, 27 + Math.sin(t * 16) * 1.5, 0, TAU); ctx.stroke(); }
      cast.draw(ctx, w.c, mood, x, y, r, t, { sx, sy, rot, phase: w.id * 1.7 });
    };
    const lit = (w: Walker): boolean => !!inside?.includes(w.id) || !!marked?.has(w.id);
    for (const w of herd) if (!lit(w)) one(w);
    if (s.bell) this.drawBell(ctx, t);
    if (this.dark > 0.01) { ctx.fillStyle = `rgba(14,6,40,${this.dark.toFixed(3)})`; ctx.fillRect(-60, 60, W + 120, v.fullH + 60); }
    const shown = fc ?? (s.drawing && !s.spent ? null : this.hint && this.hintFc);
    this.board.stand(ctx, a, s, t, shown, shown?.paths[0]?.c ?? -1);
    if (shown) this.board.ghost(ctx, a, s, shown, t);
    if (fc) guide.drawPath(ctx, fc, t);
    const drawing = s.drawing && !s.spent;
    if (this.hint && this.hintFc && !drawing) guide.drawPath(ctx, this.hintFc, t);
    for (const w of herd) if (lit(w) && !odds.includes(w.id)) one(w);
    if (s.giant) this.drawGiant(ctx, t);
    if (fc) guide.drawMarks(ctx, a, fc, t);
    if (this.hint && this.hintFc && !drawing) guide.drawMarks(ctx, a, this.hintFc, t);
    const last = (): void => { for (const w of herd) if (odds.includes(w.id)) one(w); };
    for (const p of this.pulls) { const u = (p.t + d) / 0.2, e = Math.min(1, u * u); cast.draw(ctx, p.c, 'squish', p.x + (p.tx - p.x) * e * 0.8, p.y + (p.ty - p.y) * e * 0.8, 16 * (1 - 0.7 * e), t, { sx: 1.2, sy: 0.85 }); }
    for (const p of this.tosses) { const u = Math.min(1, (p.t + d) / 0.55); cast.draw(ctx, p.c, 'wow', p.x + p.vx * d, p.y + p.vy * d, p.r * (1 - u * u * 0.8), t, { rot: p.rot }); }
    return last;
  }

  private drawGiant(ctx: Ctx, t: number): void {
    const { s, host, pv } = this;
    const { cast, fx } = host.art();
    const g = s.giant!;
    const age = s.t - g.born, fall = Math.max(0, 1 - age * 3.2), land = clamp((age - 0.31) * 5, 0, 1);
    const sq = land > 0 && land < 1 ? Math.sin(land * Math.PI) * 0.22 : 0, breath = Math.sin(t * 2.8) * 0.03;
    ctx.fillStyle = 'rgba(20,4,40,.4)'; ctx.beginPath(); ctx.ellipse(g.x, g.y + 36, 40 * (1 - fall * 0.5), 11, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + this.dark * 0.5; ctx.drawImage(fx.glows[g.c]!, g.x - 85, g.y - 85, 170, 170); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const c = pv?.kind === 'shot' ? pv.odds![0]!.c : -1;
    const mood: Mood = this.cine ? 'wow' : c === g.c ? 'fly' : c >= 0 ? 'angry' : 'idle';
    cast.draw(ctx, g.c, mood, g.x + (this.cine ? Math.sin(t * 60) * 1.5 : 0), g.y - 2 - fall * fall * 420, 42, t, { acc: true, sx: 1 + sq + breath, sy: 1 - sq - breath, phase: 2 });
    if (age > 0.5 && !this.cine) {
      // who launches it: a bubble with the small one
      const y = g.y - 62 - Math.abs(Math.sin(t * 3.4)) * 3, yy = y < 116 ? g.y + 64 : y;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = CAST[g.c]!.line; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(g.x - 27, yy - 15, 54, 30, 15); ctx.fill(); ctx.stroke();
      cast.draw(ctx, g.c, 'fly', g.x - 11, yy, 10.5, t);
      ctx.fillStyle = '#ff4f8e';
      ctx.beginPath(); ctx.roundRect(g.x + 10.5, yy - 8, 5, 10, 2.5); ctx.roundRect(g.x + 10.5, yy + 4, 5, 5, 2.5); ctx.fill();
    }
  }

  private drawBell(ctx: Ctx, t: number): void {
    const { s, host } = this;
    const { guests, cast, fx } = host.art();
    const b = s.bell!;
    let { x, y } = b;
    const from = this.hud.bellFrom, u = from ? (this.time - from[2]) / 0.45 : 1;
    if (from && u < 1) { const e = u * (2 - u); x = from[0] + (b.x - from[0]) * e; y = from[1] + (b.y - from[1]) * e - Math.sin(e * Math.PI) * 60; }
    const off = b.cool > 0 && !s.cfg.moveBell;
    const k = b.r / 25, drop = clamp((s.t - b.born) * 3, 0, 1);
    y -= (1 - drop) * 160;
    if (!off) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; ctx.drawImage(fx.glows[1]!, x - 60, y - 60, 120, 120); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    if (s.cfg.strictBell) { ctx.strokeStyle = '#2a0a3c'; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(x, y, b.r + 5, 0, TAU); ctx.stroke(); ctx.strokeStyle = CAST[b.c]!.b; ctx.lineWidth = 6 + Math.sin(t * 8); ctx.stroke(); }
    guests.draw(ctx, off ? 'bell-off' : 'bell', x, y, k * 0.95, Math.sin(t * 3) * (off ? 0.05 : 0.2));
    if (s.cfg.strictBell && u >= 1) {
      const bx = x + (x < W / 2 ? 1 : -1) * (b.r + 17), by = y + b.r * 0.6;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = CAST[b.c]!.line; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(bx, by, 16, 0, TAU); ctx.fill(); ctx.stroke();
      cast.draw(ctx, b.c, 'fly', bx, by, 11, t);
    }
  }

  private drawFlyers(ctx: Ctx, t: number, d: number): void {
    const { s, host } = this;
    const { cast, fx } = host.art();
    const back = DT - d; // flyers are drawn where they were at this very moment
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const q of this.trails.values()) {
      const n = q.pts.length, w = q.big ? 52 : 22;
      ctx.strokeStyle = `rgba(${RGB[q.c]},.32)`;
      for (let i = 1; i < n; i += 2) {
        const p0 = q.pts[i - 1]!, p1 = q.pts[Math.min(n - 1, i + 1)]!;
        ctx.lineWidth = w * (i / n);
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    this.drawTags(ctx, t, 'back');
    const slow = s.drawing && !s.spent ? T.slow! : 1;
    for (const f of s.flyers) {
      const vel = T.flySpeed! * (f.giant ? 0.75 : 1) * (f.left < 80 ? 0.45 + 0.55 * (f.left / 80) : 1) * slow;
      const x = f.landed ? f.x : f.x - f.dx * vel * back, y = f.landed ? f.y : f.y - f.dy * vel * back;
      const g = f.giant ? 210 : f.landed ? 130 : f.big ? 96 : 68;
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(fx.glows[f.c]!, x - g / 2, y - g / 2, g, g); ctx.globalCompositeOperation = 'source-over';
      if (f.banked) { ctx.strokeStyle = '#8ee8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, f.r + 7 + Math.sin(t * 34) * 2, 0, TAU); ctx.stroke(); }
      // faces stay upright: lean into the flight, never upside down
      const lean = clamp(f.dx, -1, 1) * 0.5;
      const beat = Math.sin(t * 30 + f.id) * 0.06;
      cast.draw(ctx, f.c, 'fly', x, y, f.giant ? 44 : f.big ? 22 : 19, t, { acc: true, rot: f.giant ? Math.sin(t * 9) * 0.25 : f.landed ? Math.sin(t * 22) * 0.6 : lean, sx: 1.06 + beat, sy: 0.98 - beat, phase: f.id });
    }
  }

  /** Everybody comes back for the last bow. */
  private drawParade(ctx: Ctx, t: number, age: number): void {
    const { s, host } = this;
    const { cast } = host.art();
    const base = s.H - 74;
    const boss = s.cfg.pieces?.find((p) => p.t === 'boss'), key = boss && BOSS_ART[(boss.need ?? 'colour') as keyof typeof BOSS_ART];
    if (key) {
      // the beaten boss takes a bow behind them (the finale has cleared the pieces, the stage still knows them)
      const u = clamp((age - 0.2) * 2.6, 0, 1);
      host.art().pieces.draw(ctx, `${key}-win`, W / 2, base - 136 + (1 - u * (2 - u)) * 300 - Math.abs(Math.sin(t * 5)) * 14 * u, 1.35, Math.sin(t * 5) * 0.09);
    }
    for (let i = 0; i < 4; i++) {
      const u = clamp((age - i * 0.05) * 3.2, 0, 1), r = 50, up = base + (1 - u * (2 - u)) * 220;
      const hop = Math.abs(Math.sin(t * 8 + i * 0.8)) * 26 * u, q = Math.sin(t * 16 + i * 3) * 0.05;
      ctx.fillStyle = 'rgba(20,4,40,.4)'; ctx.beginPath(); ctx.ellipse(W * (0.14 + i * 0.24), up + r, r * 0.9, r * 0.22, 0, 0, TAU); ctx.fill();
      cast.draw(ctx, i, 'fly', W * (0.14 + i * 0.24), up - hop, r, t, { acc: true, sx: 1 + q, sy: 1 - q, rot: Math.sin(t * 6 + i) * 0.1, phase: i });
    }
  }

  private drawTags(ctx: Ctx, t: number, layer: 'back' | 'front'): void {
    const a = this.host.art();
    if ((this.s.drawing && !this.s.spent) || (this.shouts.now?.prio ?? 0) >= 4 && !this.s.flyers.length) return; // the eye is on the new loop
    let top: Tag | null = null;
    for (const g of this.tags.values()) if (!top || g.n > top.n) top = g;
    if (!top) return;
    ctx.globalAlpha = 1;
    const out = 1 + Math.min(0.25, top.hold * 0.6);
    // stay inside what the zoomed camera sees
    const size = (24 + Math.min(12, Math.log2(top.n) * 1.5)) * out;
    const z = this.cam.z, f = this.cam.x, half = 14 + (top.n.toString().length + 1) * size * (1 + multTier(top.n) * 0.16) * (1 + top.bump * 0.45) * 0.36;
    const x = clamp(top.x, f * (1 - 1 / z) + half, f + (W - f) / z - half);
    drawMult(ctx, a.fx, a.text, top.n, x, top.y, size, t, top.bump, W - 40, layer);
  }

  private drawStroke(ctx: Ctx, t: number, stars: () => void): void {
    const { s, pv, fc } = this;
    const a = this.host.art();
    const path = s.path;
    if (!path || !s.drawing) return;
    const tip = s.pointer ?? path[path.length - 1]!;
    const P = path.length > 1 ? [...path, tip] : path;
    const kind = pv?.kind;
    const roped = hasRope(s);
    const mood = !roped || kind === 'tie' || kind === 'crowd' ? 'no' : kind === 'shot' || kind === 'bunch' || kind === 'finale' ? 'go' : 'idle';
    if (pv && kind !== 'none') {
      ctx.beginPath();
      for (const [x, y] of path) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fillStyle = mood === 'go' ? 'rgba(255,226,120,.16)' : mood === 'no' ? 'rgba(255,110,130,.14)' : 'rgba(255,255,255,.08)';
      ctx.fill();
    }
    const start = path[0]!;
    if (s.len > 60) {
      // the gap that is still open
      ctx.strokeStyle = 'rgba(255,248,232,.6)'; ctx.lineWidth = 3; ctx.setLineDash([2, 9]); ctx.lineDashOffset = -t * 40; ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(start[0], start[1]); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,226,63,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(start[0], start[1], 17 + Math.sin(t * 9) * 3, 0, TAU); ctx.stroke();
    }
    drawRope(ctx, P, t, { mood, tassel: true, whip: 1.8, width: 6.5, low: 1 - s.len / ropeOf(s) < 0.2 });
    stars(); // who flies stands above everything
    if (!pv) return;
    const b = guide.badgeFor(a, s, pv, fc, t, roped);
    if (!b) return;
    const [x, y] = guide.placeBadge(path, tip, fc, b.w, s.mode === 'tut' ? 190 : 128, s.H - 30);
    guide.drawBadge(ctx, b, x, y, t);
  }

  private drawHint(ctx: Ctx, t: number): void {
    const { hint, hintFc, hintT } = this;
    const a = this.host.art();
    if (!hint) return;
    if (this.s.drawing && !this.s.spent) return drawRope(ctx, hint, t, { closed: true, mood: 'go', alpha: 0.4 + Math.sin(t * 8) * 0.12, width: 5 });
    const stay = this.helping;
    if (stay) {
      // the good loop itself stays lit; the finger keeps running round it
      const [x, y] = hint.reduce(([p, q], [u, v]) => [p + u / hint.length, q + v / hint.length], [0, 0]);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75; ctx.drawImage(a.fx.glows[1]!, x - 85, y - 85, 170, 170); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      drawRope(ctx, hint, t, { closed: true, mood: 'go', alpha: 0.4 + Math.sin(t * 8) * 0.12, width: 5 });
    }
    const fade = clamp((3.1 - hintT) * 4, 0, 1);
    const P = guide.partOf(hint, hintT / 1.5);
    ctx.globalAlpha = 1;
    if (P.length > 1) drawRope(ctx, P, t, { mood: hintFc ? 'go' : 'idle', alpha: 0.9 * fade, width: 5.5 });
    const e = P[P.length - 1]!;
    ctx.globalAlpha = fade;
    if (hintT < 2.1) a.guests.draw(ctx, 'hand', e[0], e[1] + (hintFc ? 8 : 0), 1, -0.4);
    ctx.globalAlpha = 1;
  }

  /** The last loop: it must be a big one, and the picture says so. */
  private drawFinaleCall(ctx: Ctx, t: number): void {
    const { s, host } = this;
    const a = host.art();
    if (s.finaleT < 0.5) return;
    const cx = W / 2, cy = (s.A.y0 + s.A.y1) / 2 + 10, r = 132, u = ((s.finaleT - 0.5) % 1.7) / 1.3;
    const P: Point[] = [];
    for (let i = 0; i <= 40 * Math.min(1, u); i++) { const q = 0.8 - (i / 40) * TAU; P.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r]); }
    if (P.length > 2) drawRope(ctx, P, t, { mood: 'go', width: 7, alpha: 0.95 });
    const e = P[P.length - 1] ?? [cx + r * 0.7, cy + r * 0.7];
    a.text.draw(ctx, 'おおきく', cx, cy - 24, 46, { style: 'gold', t, wave: 3, age: s.finaleT - 0.5 });
    a.text.draw(ctx, 'かこんで！', cx, cy + 26, 46, { style: 'gold', t, wave: 3, age: s.finaleT - 0.6 });
    a.guests.draw(ctx, 'hand', e[0], e[1], 1.25, -0.4);
  }
}
