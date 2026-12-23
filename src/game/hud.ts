/**
 * hud: the strip above the plaza (y 0..98 of the world). Score and time, and the lantern that
 * stores the power of the last loop: it swells and glows all game long. Ropes, the streak and the
 * stored power are strangers at first: each comes in when it matters for the first time, one at a
 * time, with one line of words. Later they show only while they have something to say.
 */
import { sunburst } from '../art/effects';
import { goalLeft, lampsNeeded, LESSONS, T, worth, type State } from '../sim/rules';
import { goalIcon, goalShare } from './stage-pics';
import { W, type Art } from './view';
import { LAST, LAST_SIZE, HELLO, HELLO_SIZE, LESSON_TEXT, PAID, TAG_SIZE, worthTag } from './words';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

export type Part = 'rope' | 'streak' | 'store' | 'fever';
export type Seen = Partial<Record<Part, boolean>>;
type BeatName = 'streak' | 'rope' | 'store' | 'level';
/** The points of one shot: they rise where it ended and fly into the score. */
interface Pay { n: number; x: number; y: number; t: number }
const PAY = { hold: 0.32, fly: 0.34 };

interface Mote { x: number; y: number; bx: number; by: number; t: number; life: number; coil: boolean }

/** Where the bubble of a newcomer points. */
const HELLO_X = { rope: 298, streak: 104, store: 196 };
const HELLO_TIME = 2.6;
/** So many lanterns still stand in a row; more are counted. */
const ROW = 5;
const HOME = { x: 196, y: 47 };
/** The finale counts its points for this long. */
const COUNT_TIME = 1.8;
const ease = (u: number): number => { const v = Math.max(0, Math.min(1, u)); return v * (2 - v); };

export class HudState {
  /** The score on screen runs after `due`: what the shots have paid in so far. */
  shown = 0;
  private due = 0;
  pays: Pay[] = [];
  /** 1 when points have just arrived, falling to 0. */
  bump = 0;
  /** Way of the shrine at the start of a stage. */
  way = 1;
  /** The points have reached the score. */
  onPaid: () => void = () => undefined;
  /** Where the bell flew off, and when. */
  bellFrom: [number, number, number] | null = null;
  private readonly beats: Record<BeatName, number> = { streak: 0, rope: 0, store: 0, level: 0 };
  /** 0 hidden .. 1 there. */
  readonly there: Record<'rope' | 'streak' | 'store', number> = { rope: 0, streak: 0, store: 0 };
  lantern = { x: HOME.x, y: HOME.y, k: 0.7, burst: -1 };
  private stage: 'strip' | 'centre' | 'gone' = 'strip';
  gain = { n: 0, t: 9 };
  motes: Mote[] = [];
  hello: { part: 'rope' | 'streak' | 'store'; t: number } | null = null;
  private waiting: { part: 'rope' | 'streak' | 'store'; go: () => void }[] = [];
  /** Gained, but the light has not arrived yet. */
  private held = 0;
  private mult = 3;
  private ropeT = 9;
  private readonly seen: Seen;
  private readonly onSeen: (p: Part) => void;
  /** The points of the finale on their way: from the old score, for so many seconds. */
  private count: { from: number; t: number; tick: number } | null = null;
  /** Real seconds since they arrived. */
  private landed = -1;
  /** One more click of the counter; 0..7 on the way up. */
  onTick: (step: number) => void = () => undefined;
  /** The light has reached the lantern. */
  onStored: () => void = () => undefined;

  constructor(seen: Seen, onSeen: (p: Part) => void) {
    this.seen = seen;
    this.onSeen = onSeen;
  }

  reset(s: State): void {
    this.shown = this.due = s.score;
    const m = s.props.find((p) => p.t === 'mikoshi'), h = s.props.find((p) => p.t === 'shrine');
    this.way = m && h ? Math.max(1, Math.hypot(m.x - h.x, m.y - h.y) - h.r) : 1;
    this.mult = s.finaleMult;
    if (s.phase === 'finale') this.finale();
  }
  beat(n: BeatName): void {
    this.beats[n] = 1;
  }
  of(n: BeatName): number {
    return this.beats[n];
  }
  knows(p: Part): boolean {
    return !!this.seen[p];
  }
  meet(p: Part): void {
    if (!this.seen[p]) this.onSeen(p);
  }
  /** Newcomers queue up; everybody else just does what they came for. */
  private bring(part: 'rope' | 'streak' | 'store', go: () => void): void {
    const q = this.waiting.find((w) => w.part === part);
    if (q) { const was = q.go; q.go = part === 'store' ? () => { was(); go(); } : go; } else if (this.seen[part]) go();
    else this.waiting.push({ part, go });
  }

  /** A good shot in a row. */
  streak(n: number): void {
    if (n >= 2 || this.seen.streak) this.bring('streak', () => this.beat('streak'));
  }
  /** A cord was used at x, y. */
  rope(x: number, y: number): void {
    const fresh = !this.seen.rope;
    this.bring('rope', () => {
      this.ropeT = 0;
      if (fresh) this.motes.push({ x, y, bx: 340, by: y * 0.5, t: 0, life: 0.6, coil: true });
    });
  }
  refund(): void {
    this.ropeT = 0;
    this.beat('rope');
  }
  /** The light of a great shot leaves x, y for the lantern. */
  store(gain: number, x: number, y: number): void {
    this.held += gain;
    this.bring('store', () => {
      const n = Math.min(14, 5 + gain);
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, q = i / n;
        this.motes.push({ x: x + side * q * 26, y: y + Math.sin(i * 2.4) * 18, bx: (x + HOME.x) / 2 + side * (40 + q * 90), by: (y + HOME.y) / 2 - 30 * q, t: -i * 0.022, life: 0.62, coil: false });
      }
      this.gain = { n: this.held, t: -0.62 };
    });
  }
  /** A shot is over: `n` points leave x, y for the score. */
  pay(n: number, x: number, y: number, H = 540): void {
    if (n <= 0) return;
    const last = this.pays.at(-1);
    if (last && last.t < 0.12) { last.n += n; return; } // twins land together
    this.pays.push({ n, x: Math.max(70, Math.min(W - 70, x)), y: y - 74 > 150 ? Math.min(H - 60, y - 74) : Math.min(H - 40, y + 46), t: 0 }); // over the ×N, so it need not cross it on the way up; near the score under it
  }
  finale(): void {
    this.shown = this.due += this.pays.reduce((n, p) => n + p.n, 0);
    this.pays = [];
    this.stage = 'centre';
    this.there.store = 1;
    this.held = 0;
    this.motes = [];
    this.waiting = [];
    this.hello = null;
    this.beat('store');
  }
  fire(): void {
    this.stage = 'gone';
    this.lantern.burst = 0;
    this.count = { from: this.shown, t: 0, tick: 0 };
  }
  /** Seconds until all points are counted. */
  get counting(): number {
    return this.count ? COUNT_TIME - this.count.t : 0;
  }
  get inFinale(): boolean {
    return this.stage !== 'strip';
  }
  /** Count on the real clock `dt`: a hit stop or slow motion does not hold it up. */
  run(s: State, dt: number): void {
    if (this.landed >= 0) this.landed += dt;
    const c = this.count;
    if (!c) return;
    c.t += dt;
    const u = Math.min(1, c.t / COUNT_TIME);
    this.shown = c.from + (s.score - c.from) * u;
    if (u >= 1) { this.count = null; this.landed = 0; return; }
    const n = Math.floor(c.t / 0.12);
    if (n > c.tick) { c.tick = n; this.onTick(Math.min(7, Math.round((n - 1) * (7 / 13)))); }
  }
  /** Size of the score under the big number: one bump when it lands. */
  get punch(): number {
    const u = this.landed / 0.3;
    return this.landed < 0 || u >= 1 ? 1 : 1 + 0.25 * Math.sin(Math.PI * (1 - (1 - u) ** 2));
  }
  get multShown(): number {
    return Math.round(this.mult);
  }
  /** How full the lantern is, 0..1. */
  get full(): number {
    return Math.max(0, Math.min(1, Math.log(Math.max(3, this.mult) / 3) / Math.log(T.multCap / 3)));
  }

  /** `talk`: a card is on screen, newcomers wait. */
  update(s: State, dt: number, talk = false): void {
    for (const p of this.pays) {
      p.t += dt;
      if (p.t < PAY.hold + PAY.fly) continue;
      this.due += p.n;
      this.bump = 1;
      this.onPaid();
    }
    if (this.pays.length) this.pays = this.pays.filter((p) => p.t < PAY.hold + PAY.fly);
    this.bump *= Math.pow(0.004, dt);
    const gap = this.due - this.shown;
    if (gap > 0 && !this.count) this.shown = gap < 2 ? this.due : this.shown + gap * (1 - Math.pow(0.0004, dt));
    // the light arrives
    if (this.held && this.gain.t < 0 && this.gain.t + dt >= 0) { this.held = 0; this.beat('store'); this.onStored(); }
    this.gain.t += dt;
    this.mult += (s.finaleMult - this.held - this.mult) * (1 - Math.pow(0.002, dt));
    for (const m of this.motes) m.t += dt;
    if (this.motes.length) this.motes = this.motes.filter((m) => m.t < m.life);
    for (const k of Object.keys(this.beats) as BeatName[]) this.beats[k] *= Math.pow(0.02, dt);

    // who is on the strip
    if (this.hello && (this.hello.t += dt) > HELLO_TIME) this.hello = null;
    if (!this.hello && !talk && this.waiting.length && s.phase === 'play') {
      const w = this.waiting.shift()!;
      this.hello = { part: w.part, t: 0 };
      this.meet(w.part);
      w.go();
    }
    this.ropeT = s.ropes < T.charges ? 0 : this.ropeT + dt;
    const greet = this.hello?.part;
    const want = {
      rope: !!this.seen.rope && (greet === 'rope' || this.ropeT < 0.9),
      streak: s.mode === 'run' && (s.lamps > 0 || s.fever > 0 || greet === 'streak'),
      store: this.stage !== 'strip' || (s.mode === 'run' && !!this.seen.store),
    };
    for (const k of ['rope', 'streak', 'store'] as const) this.there[k] = Math.max(0, Math.min(1, this.there[k] + (want[k] ? dt * 4.5 : -dt * 4)));

    const full = this.full;
    const to = this.stage === 'strip' ? [HOME.x, HOME.y, 0.86 + full * 0.84] : [W / 2, 56, 1.5 + full * 0.4];
    const e = 1 - Math.pow(0.004, dt);
    this.lantern.x += (to[0]! - this.lantern.x) * e;
    this.lantern.y += (to[1]! - this.lantern.y) * e;
    this.lantern.k += (to[2]! - this.lantern.k) * e;
    if (this.lantern.burst >= 0) this.lantern.burst += dt;
  }
}

function pill(ctx: Ctx, x: number, y: number, w: number, h: number, col = 'rgba(16,8,44,.66)'): void {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
}
/** Scale around a point: things on the strip pop in and out. */
function popped(ctx: Ctx, x: number, y: number, u: number, f: () => void): void {
  if (u <= 0.02) return;
  const k = ease(u) + Math.sin(Math.min(1, u) * Math.PI) * 0.35;
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y);
  f();
  ctx.restore();
}

export function drawHud(ctx: Ctx, a: Art, s: State, h: HudState, t: number, d: number): void {
  if (s.mode === 'tut') return drawLesson(ctx, a, s, t);
  const { text, guests, cast } = a;
  const fin = s.phase !== 'play';
  const run = s.mode === 'run';
  if (!fin) {
    text.draw(ctx, fmt(h.shown), 14, 31, 33 * (1 + h.bump * 0.24), { style: h.bump > 0.35 ? 'gold' : 'white', fix: 33, align: 'left', maxW: (run ? 132 : 220) * (1 + h.bump * 0.2) });

    if (run) {
      popped(ctx, 60, 71, h.there.streak, () => {
        // one row of lanterns on a cord, all the game long: when every one burns, the fever begins
        const all = lampsNeeded(s);
        if (all > ROW) {
          // too many for a row: one lantern, and how many are still missing
          light(ctx, a, 28, 72, true, t, h.of('streak'), s.fever > 0, 1.25);
          if (s.fever <= 0) text.draw(ctx, `あと ${all - s.lamps}`, 45, 73, 18 * (1 + h.of('streak') * 0.15), { style: 'white', fix: 18, align: 'left', maxW: 70 });
          if (h.knows('streak') && s.streak > 0) text.draw(ctx, '×' + (1 + s.streak), 134, 72, 22 * (1 + h.of('streak') * 0.35), { style: 'pink', fix: 24, maxW: 34 });
          return;
        }
        const gap = 22, end = 25 + (all - 1) * gap;
        ctx.strokeStyle = 'rgba(255,248,232,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, 62); ctx.quadraticCurveTo((14 + end) / 2, 68, end + 11, 62); ctx.stroke();
        if (h.knows('streak') && s.streak > 0) text.draw(ctx, '×' + (1 + s.streak), end + 25, 72, 22 * (1 + h.of('streak') * 0.35), { style: 'pink', fix: 24, maxW: 34 });
        for (let i = 0; i < all; i++) light(ctx, a, 25 + i * gap, 72, i < s.lamps, t, i === Math.max(1, s.lamps) - 1 ? h.of('streak') : 0, s.fever > 0);
      });
      popped(ctx, 298, 72, h.there.rope, () => {
        for (let i = 0; i < T.charges; i++) {
          const x = 264 + i * 34, on = i < s.ropes;
          guests.draw(ctx, on ? 'coil' : 'coil-off', x, 72, 0.6 * (1 + (on ? h.of('rope') * 0.3 : 0)));
          if (i === s.ropes) {
            const u = s.ropeT / (s.fever > 0 ? T.feverCharge : T.chargeTime);
            ctx.strokeStyle = '#8ee8ff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, 72, 10, -1.57, -1.57 + TAU * Math.min(1, u)); ctx.stroke();
          }
        }
      });
    } else {
      // the goal: things to fill, one by one
      const g = s.cfg.goal!, done = g.n - goalLeft(s), row = g.type === 'bell' || (g.type === 'giant' && g.n <= 4);
      pill(ctx, 14, 57, 208, 30);
      if (!row) {
        // the thing itself, then a bar with one field for each of them
        const carry = g.type === 'carry', x0 = g.type === 'pop' ? 22 : 52, w = (carry ? 176 : 134) - x0, share = goalShare(s, h.way), n = g.n <= 12 && !carry ? g.n : 1;
        for (let i = 0; i < n; i++) {
          const fw = (w - (n - 1) * 2) / n, u = Math.max(0, Math.min(1, share * n - i));
          pill(ctx, x0 + i * (fw + 2), 65, fw, 14, 'rgba(255,255,255,.18)');
          if (u > 0.02) pill(ctx, x0 + i * (fw + 2), 65, Math.max(Math.min(fw, 8), fw * u), 14, '#ffd23f');
        }
        if (g.type !== 'pop') goalIcon(ctx, a, g, s, 33, 71, t);
        if (carry) a.pieces.draw(ctx, 'home', 200, 72, 0.46);
        else text.draw(ctx, `あと ${goalLeft(s)}`, 178, 73, 18, { style: 'white', maxW: 82 });
      } else for (let i = 0; i < g.n; i++) {
        const x = 36 + i * 34, on = i < done;
        if (g.type === 'bell') guests.draw(ctx, on ? 'bell' : 'bell-off', x, 74, on ? 0.56 : 0.46);
        else if (on) cast.draw(ctx, i % 4, 'fly', x, 72, 12.5, t);
        else { ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, 72, 11, 0, TAU); ctx.fill(); ctx.stroke(); }
      }
      if (row) text.draw(ctx, `あと ${goalLeft(s)}`, 186, 73, 18, { style: 'white', maxW: 70 });
      pill(ctx, 230, 57, 88, 30);
      guests.draw(ctx, 'coil', 250, 72, 0.6);
      text.draw(ctx, '×' + Math.max(0, s.loopsLeft), 288, 73, 22, { style: s.loopsLeft <= 2 ? 'red' : 'white' });
    }

    // time, or the fever running out
    const left = Math.max(0, s.cfg.time - s.t), hot = s.fever > 0;
    pill(ctx, 14, 91, 347, 7, 'rgba(16,8,44,.7)');
    const u = hot ? s.fever / Math.max(1, s.feverLen) : left / s.cfg.time;
    if (u > 0.01) pill(ctx, 14, 91, Math.max(7, 347 * u), 7, hot ? '#ff6fc0' : left < 10 ? (Math.sin(t * 12) > 0 ? '#ff5a6a' : '#ffb0b0') : '#8ee8ff');
  } else if (s.phase === 'finale' && !s.finaleShot) {
    pill(ctx, 60, 98, 255, 7, 'rgba(16,8,44,.7)');
    pill(ctx, 60, 98, Math.max(7, 255 * Math.max(0, 1 - s.finaleT / T.finaleWait)), 7, '#ffe23f');
  }
  if (run || fin) drawLantern(ctx, a, s, h, t);
  if (!fin && worth(s) > 1) tag(ctx, a, s, h, t);
  if (fin && h.inFinale) text.draw(ctx, fmt(h.shown), W / 2, 124, 48 * h.punch, { style: 'white', fix: 48, maxW: 330 });
  drawMotes(ctx, a, h, d);
  if (!fin) for (const p of h.pays) pay(ctx, a, p, d);
  if (h.hello && !fin) hello(ctx, a, h.hello.part, h.hello.t + d);
}

/** 「+1,240」 pops up where the shot ended, waits a breath, and dives into the score. */
function pay(ctx: Ctx, a: Art, p: Pay, d: number): void {
  const t = p.t + d, str = '+' + fmt(p.n), size = Math.min(PAID[1], PAID[0] + 5 * Math.log10(Math.max(1, p.n / 30)));
  const u = Math.max(0, Math.min(1, (t - PAY.hold) / PAY.fly)), e = u * u, v = 1 - e;
  const born = Math.min(1, t / 0.12), k = (born * (2 - born) + Math.sin(born * Math.PI) * 0.25) * (1 - e * 0.42);
  const y0 = p.y - 6 - Math.min(1, t / PAY.hold) * 12, x = v * v * p.x + 2 * v * e * 40 + e * e * 62, y = v * v * y0 + 2 * v * e * (y0 * 0.45) + e * e * 32;
  a.text.draw(ctx, str, x, y, size * k, { style: 'gold', fix: size, maxW: 220 });
}

/** The star of the run: it hangs in the middle, swells and brightens with every great shot. */
function drawLantern(ctx: Ctx, a: Art, s: State, h: HudState, t: number): void {
  const { text, guests, fx } = a;
  const l = h.lantern, b = h.of('store'), full = h.full, fin = h.inFinale;
  if (l.burst < 0) popped(ctx, l.x, l.y, h.there.store, () => {
    const k = l.k * (1 + b * 0.28) * (1 + Math.sin(t * 3.1) * 0.02 * (1 + full * 2)), glow = (96 + full * 190) * (1 + b * 0.5) * (fin ? 1.4 : 1);
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, 0.35 + full * 0.8 + b * 0.4);
    ctx.drawImage(fx.glows[1]!, -glow / 2, -glow / 2, glow, glow);
    if (full > 0.3 || fin) { ctx.globalAlpha = Math.min(1, full * 0.9 + (fin ? 0.3 : 0)); sunburst(ctx, glow * 0.62, t * 0.35, full > 0.95); }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    const shake = fin ? Math.sin(t * 47) * 1.6 : 0;
    const swing = Math.sin(t * 2.4) * (0.06 + b * 0.2);
    guests.draw(ctx, 'power', l.x + shake, l.y, k, swing);
    // the flame inside: nearly out at first, blazing at the end
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, full * 0.85 + b * 0.5);
    ctx.drawImage(fx.glows[1]!, l.x + shake - 34 * k, l.y - 32 * k, 68 * k, 64 * k);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // it counts at the end, unlike the tag under it, which counts now
    if (!fin) text.draw(ctx, LAST, l.x, l.y - 11 - full * 8, LAST_SIZE, { style: 'white' });
    text.draw(ctx, '×' + h.multShown, l.x + shake, l.y + (fin ? 1 : 5), (19 + full * 13) * (fin ? 1.35 : 1) * (1 + b * 0.3), { style: 'white', fix: (19 + full * 13) * (fin ? 1.35 : 1), maxW: 60 * l.k + (fin ? 30 : 0) });
    if (!fin && h.gain.t >= 0 && h.gain.t < 0.9) { ctx.globalAlpha = Math.min(1, (0.9 - h.gain.t) * 4); text.draw(ctx, '+' + h.gain.n, l.x + 48 * l.k, l.y - 14 - ease(h.gain.t * 2) * 10, 22, { style: 'gold' }); ctx.globalAlpha = 1; }
  });
  else if (fin) {
    // it opens: the halves fly apart and the number comes out
    const u = l.burst / 0.5, e = Math.min(1, l.burst / 0.2);
    if (u < 1) for (const half of [-1, 1]) {
      ctx.save();
      ctx.globalAlpha = 1 - u * u;
      ctx.translate(l.x + half * ease(u) * 90, l.y - Math.sin(u * 2.4) * 26);
      ctx.rotate(half * u * 1.5);
      ctx.beginPath(); ctx.rect(half < 0 ? -80 : 0, -80, 80, 160); ctx.clip();
      guests.draw(ctx, 'power', 0, 0, l.k * 1.25, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    text.draw(ctx, '×' + s.finaleMult, W / 2, 56, 62 * (1 + (1 - e) * 1.2), { style: 'pink', fix: 62, t, wave: 3, maxW: 300 });
  }
}

/** What a friend is worth: a tag that hangs on the big lantern, on a stage beside the score. */
function tag(ctx: Ctx, a: Art, s: State, h: HudState, t: number): void {
  const n = worth(s), hot = s.fever > 0, run = s.mode === 'run', b = h.of('level'), str = worthTag(n);
  const x = run ? h.lantern.x : 274, y = run ? 80 : 31, k = (1 + b * 0.5) * (hot ? 1.12 + Math.sin(t * 9) * 0.06 : 1), w = a.text.width(str, TAG_SIZE) + 18;
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(run ? Math.sin(t * 2.4) * 0.05 : 0);
  ctx.fillStyle = hot ? '#ff3f8e' : '#8a3bd8'; ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(-w / 2, -11, w, 22, 11); ctx.fill(); ctx.stroke();
  a.text.draw(ctx, str, 0, 1, TAG_SIZE, { style: 'white', fix: TAG_SIZE });
  ctx.restore();
}

function drawMotes(ctx: Ctx, a: Art, h: HudState, d: number): void {
  if (!h.motes.length) return;
  const at = (m: Mote, u: number, ex: number, ey: number): [number, number] => { const v = 1 - u; return [v * v * m.x + 2 * v * u * m.bx + u * u * ex, v * v * m.y + 2 * v * u * m.by + u * u * ey]; };
  for (const m of h.motes) {
    const u = (m.t + d) / m.life;
    if (u < 0 || u > 1) continue;
    const e = u * u * (3 - 2 * u);
    if (m.coil) { const [x, y] = at(m, e, 298, 72); a.guests.draw(ctx, 'coil', x, y, 1.5 - e * 0.9, e * 6); continue; }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,214,90,.75)'; ctx.lineCap = 'round'; ctx.lineWidth = 6;
    const [x, y] = at(m, e, h.lantern.x, h.lantern.y), [px, py] = at(m, Math.max(0, e - 0.09), h.lantern.x, h.lantern.y);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
    ctx.drawImage(a.fx.glows[1]!, x - 24, y - 24, 48, 48);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill();
  }
}

/** The bubble under a newcomer. It ends above y 142. */
function hello(ctx: Ctx, a: Art, part: 'rope' | 'streak' | 'store', age: number): void {
  const str = HELLO[part], x = HELLO_X[part];
  const u = Math.min(1, age / 0.18) * Math.min(1, (HELLO_TIME - age) / 0.15);
  if (u <= 0.02) return;
  const w = Math.min(330, a.text.width(str, HELLO_SIZE) + 30), bx = Math.max(w / 2 + 10, Math.min(W - w / 2 - 10, x)), y = 123 + Math.sin(age * 6) * 1.5;
  popped(ctx, x, 100, u, () => {
    ctx.fillStyle = '#fff8e4'; ctx.strokeStyle = '#ff5c7c'; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - 9, y - 14); ctx.lineTo(x, y - 27); ctx.lineTo(x + 9, y - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(bx - w / 2, y - 17, w, 34, 17); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 7, y - 14); ctx.lineTo(x, y - 24); ctx.lineTo(x + 7, y - 14); ctx.fill();
    a.text.draw(ctx, str, bx, y + 1, HELLO_SIZE, { style: 'white', maxW: w - 20 });
  });
}

/** One of the lanterns on the way to the fever; `k`: smaller when there are many. */
function light(ctx: Ctx, a: Art, x: number, y: number, on: boolean, t: number, beat: number, fever: boolean, k = 1): void {
  if (on || fever) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; ctx.drawImage(a.fx.glows[4]!, x - 20 * k, y - 20 * k, 40 * k, 40 * k); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  const r = 8.5 * k * (1 + beat * 0.5 + (fever ? Math.sin(t * 14 + x) * 0.1 : 0));
  ctx.fillStyle = on || fever ? '#ff5c9c' : 'rgba(255,255,255,.16)';
  ctx.strokeStyle = on || fever ? '#fff' : 'rgba(255,255,255,.35)';
  ctx.lineWidth = 2.4 * Math.max(0.7, k);
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.12, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (on || fever) { ctx.fillStyle = 'rgba(255,240,190,.9)'; ctx.beginPath(); ctx.ellipse(x - 1, y, r * 0.45, r * 0.6, 0, 0, TAU); ctx.fill(); }
}

function drawLesson(ctx: Ctx, a: Art, s: State, t: number): void {
  const n = s.lesson ?? 0;
  const { text, cast } = a;
  ctx.fillStyle = 'rgba(43,20,84,.95)'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(14, 64, 347, 104, 28); ctx.fill(); ctx.stroke();
  for (let i = 0; i < LESSONS.length; i++) {
    const on = i < n || s.phase === 'over', now = i === n && !on;
    ctx.fillStyle = on ? '#ffe23f' : now ? '#fff' : 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.arc(W / 2 + (i - 1) * 26, 84, now ? 7 + Math.sin(t * 6) : 6, 0, TAU); ctx.fill();
  }
  const [l1, l2] = LESSON_TEXT[n]!;
  text.draw(ctx, l1, W / 2, 113, 27, { style: 'white', maxW: 214 });
  text.draw(ctx, l2, W / 2, 145, 28, { style: 'gold', maxW: 306 });
  // both kinds sit in the upper corners, so that the long line has the whole width
  cast.draw(ctx, 0, 'fly', 46, 94, 19, t);
  cast.draw(ctx, n === 2 ? 0 : 1, 'idle', 329, 92, 18, t, { phase: 1 });
}
