/**
 * hud: the strip above the plaza (y 0..98 of the world). Score, time, ropes, the lights that lead
 * to the fever, and the lantern that stores the power of the last loop.
 */
import { goalLeft, LESSONS, T, type State } from '../sim/rules';
import { W, type Art } from './view';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

type BeatName = 'streak' | 'rope' | 'store' | 'score';

export class HudState {
  /** The score on screen runs after the real one. */
  shown = 0;
  /** Where the bell flew off, and when. */
  bellFrom: [number, number, number] | null = null;
  private readonly beats: Record<BeatName, number> = { streak: 0, rope: 0, store: 0, score: 0 };
  /** The lantern: in the strip, or in the middle for the last loop. */
  lantern = { x: 32, y: 71, k: 0.6, burst: -1 };
  private stage: 'strip' | 'centre' | 'gone' = 'strip';
  gain = { n: 0, t: 9 };
  private mult = 0;

  reset(s: State): void {
    this.shown = s.score;
    this.mult = s.finaleMult;
    if (s.phase === 'finale') this.finale();
  }
  beat(n: BeatName): void {
    this.beats[n] = 1;
  }
  of(n: BeatName): number {
    return this.beats[n];
  }
  store(gain: number): void {
    this.beat('store');
    this.gain = { n: gain, t: 0 };
  }
  finale(): void {
    this.stage = 'centre';
    this.beat('store');
  }
  fire(): void {
    this.stage = 'gone';
    this.lantern.burst = 0;
  }
  get multShown(): number {
    return Math.round(this.mult);
  }

  update(s: State, dt: number): void {
    const gap = s.score - this.shown;
    if (gap > 0) {
      this.shown = gap < 2 ? s.score : this.shown + gap * (1 - Math.pow(0.0015, dt));
      this.beats.score = Math.min(1, this.beats.score + dt * 6);
    }
    this.mult += (s.finaleMult - this.mult) * (1 - Math.pow(0.002, dt));
    this.gain.t += dt;
    for (const k of Object.keys(this.beats) as BeatName[]) this.beats[k] *= Math.pow(0.02, dt);
    const to = this.stage === 'strip' ? [32, 71, 0.6] : this.stage === 'centre' ? [W / 2 - 46, 58, 1.35] : [W / 2, 150, 1.7];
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

export function drawHud(ctx: Ctx, a: Art, s: State, h: HudState, t: number, _d: number): void {
  if (s.mode === 'tut') return drawLesson(ctx, a, s, t);
  const { text, guests, cast } = a;
  const fin = s.phase !== 'play';
  const run = s.mode === 'run';
  if (!fin) {
    text.draw(ctx, fmt(h.shown), 14, 31, 33 * (1 + Math.min(0.16, h.of('score') * 0.16)), { style: 'white', align: 'left', maxW: 220 });

    if (run) {
      pill(ctx, 14, 57, 104, 29);
      for (let i = 0; i < T.feverStreak; i++) light(ctx, a, 137 + i * 22, 71, i < Math.min(T.feverStreak, s.streak), t, i === s.streak - 1 ? h.of('streak') : 0, s.fever > 0);
      if (s.streak > 0) text.draw(ctx, '×' + (1 + s.streak), 239, 72, 21 * (1 + h.of('streak') * 0.3), { style: 'pink' });
      for (let i = 0; i < T.charges; i++) {
        const x = 286 + i * 32, on = i < s.ropes;
        guests.draw(ctx, on ? 'coil' : 'coil-off', x, 72, 0.6 * (1 + (on ? h.of('rope') * 0.3 : 0)));
        if (i === s.ropes) {
          const u = s.ropeT / (s.fever > 0 ? T.feverCharge : T.chargeTime);
          ctx.strokeStyle = '#8ee8ff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, 72, 10, -1.57, -1.57 + TAU * Math.min(1, u)); ctx.stroke();
        }
      }
    } else {
      // the goal: things to fill, one by one
      const g = s.cfg.goal!, done = g.n - goalLeft(s);
      pill(ctx, 14, 57, 208, 30);
      if (g.type === 'pop') {
        pill(ctx, 22, 65, 112, 14, 'rgba(255,255,255,.16)');
        pill(ctx, 22, 65, Math.max(14, 112 * Math.min(1, done / g.n)), 14, '#ffd23f');
        text.draw(ctx, `あと ${goalLeft(s)}`, 178, 73, 18, { style: 'white', maxW: 82 });
      } else for (let i = 0; i < g.n; i++) {
        const x = 36 + i * 34, on = i < done;
        if (g.type === 'bell') guests.draw(ctx, on ? 'bell' : 'bell-off', x, 74, on ? 0.56 : 0.46);
        else if (on) cast.draw(ctx, i % 4, 'fly', x, 72, 12.5, t);
        else { ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, 72, 11, 0, TAU); ctx.fill(); ctx.stroke(); }
      }
      if (g.type !== 'pop') text.draw(ctx, `あと ${goalLeft(s)}`, 186, 73, 18, { style: 'white', maxW: 70 });
      pill(ctx, 230, 57, 88, 30);
      guests.draw(ctx, 'coil', 250, 72, 0.6);
      text.draw(ctx, '×' + Math.max(0, s.loopsLeft), 288, 73, 22, { style: s.loopsLeft <= 2 ? 'red' : 'white' });
    }

    // time, or the fever running out
    const left = Math.max(0, s.cfg.time - s.t), hot = s.fever > 0;
    pill(ctx, 14, 91, 347, 7, 'rgba(16,8,44,.7)');
    const u = hot ? s.fever / T.feverTime : left / s.cfg.time;
    if (u > 0.01) pill(ctx, 14, 91, Math.max(7, 347 * u), 7, hot ? '#ff6fc0' : left < 10 ? (Math.sin(t * 12) > 0 ? '#ff5a6a' : '#ffb0b0') : '#8ee8ff');
  } else if (s.phase === 'finale' && !s.finaleShot) {
    pill(ctx, 60, 91, 255, 7, 'rgba(16,8,44,.7)');
    pill(ctx, 60, 91, Math.max(7, 255 * Math.max(0, 1 - s.finaleT / T.finaleWait)), 7, '#ffe23f');
  }

  if (run || fin) {
    const l = h.lantern, b = h.of('store');
    if (l.burst < 0) {
      guests.draw(ctx, 'power', l.x, l.y, l.k * (1 + b * 0.25), Math.sin(t * 2.4) * 0.1);
      text.draw(ctx, '×' + h.multShown, l.x + 35 * l.k + (fin ? 46 : 26), l.y + 1, 36 * l.k * (1 + b * 0.25), { style: h.multShown >= 32 ? 'pink' : 'gold', maxW: fin ? 120 : 62 });
      if (!fin && h.gain.t < 0.9) { ctx.globalAlpha = Math.min(1, (0.9 - h.gain.t) * 4); text.draw(ctx, '+' + h.gain.n, 78, 104 + h.gain.t * 6, 20, { style: 'gold' }); ctx.globalAlpha = 1; }
    } else if (s.phase === 'finale') {
      const e = Math.min(1, l.burst / 0.2);
      text.draw(ctx, '×' + s.finaleMult, W / 2, 60, 62 * (1 + (1 - e) * 1.2), { style: 'pink', t, wave: 3, maxW: 300 });
    }
  }
}

/** One of the four lights on the way to the fever. */
function light(ctx: Ctx, a: Art, x: number, y: number, on: boolean, t: number, beat: number, fever: boolean): void {
  if (on || fever) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8; ctx.drawImage(a.fx.glows[4]!, x - 20, y - 20, 40, 40); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  const r = 8.5 * (1 + beat * 0.5 + (fever ? Math.sin(t * 14 + x) * 0.1 : 0));
  ctx.fillStyle = on || fever ? '#ff5c9c' : 'rgba(255,255,255,.16)';
  ctx.strokeStyle = on || fever ? '#fff' : 'rgba(255,255,255,.35)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.12, 0, 0, TAU); ctx.fill(); ctx.stroke();
  if (on || fever) { ctx.fillStyle = 'rgba(255,240,190,.9)'; ctx.beginPath(); ctx.ellipse(x - 1, y, r * 0.45, r * 0.6, 0, 0, TAU); ctx.fill(); }
}

const SAY = [
  ['すくない いろが', 'とぶよ'],
  ['おされた', 'はんたいへ とぶよ'],
  ['おなじ いろに', 'あてると ×2！'],
];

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
  const [l1, l2] = SAY[n]!;
  text.draw(ctx, l1!, W / 2, 114, 27, { style: 'white', maxW: 250 });
  text.draw(ctx, l2!, W / 2, 146, 29, { style: 'gold', maxW: 250 });
  cast.draw(ctx, 0, 'fly', 46, 128, 20, t);
  cast.draw(ctx, n === 2 ? 0 : 1, 'idle', 329, 128, 20, t, { phase: 1 });
}
