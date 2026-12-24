/**
 * screens: title, menu and result. The pictures are drawn on the canvas, the buttons are real
 * buttons over it (large, focusable, never cut off by the home bar).
 */
import { drawRope, sunburst } from '../art/effects';
import { Armed } from './arm';
import { goalLeft, RANKS, type Goal, type StageMode, type State } from '../sim/rules';
import type { Item, nextItem } from './dex';
import { fmt } from './hud';
import { drawSnow } from './season';
import { goalShare, stagePic } from './stage-pics';
import { nameOf, starRopes, starsOf, tipOf } from './stages';
import type { Art, View } from './view';
import { TIP_SIZE, titleLines } from './words';

type Ctx = CanvasRenderingContext2D;
type P2 = readonly [number, number];
const TAU = Math.PI * 2;
const FACE = '"Hiragino Maru Gothic ProN", "Hiragino Sans", system-ui, sans-serif';

const CSS = `
.gs-overlay.gs-start-gate{justify-content:flex-end;background:none}
.gs-overlay.gs-start-gate .gs-label,.gy-btn{border:0;font:800 24px/1.1 "Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif;color:#fff;letter-spacing:.02em;
 text-shadow:0 2px 0 #8c1640,0 0 3px #8c1640,1px 1px 0 #8c1640,-1px 1px 0 #8c1640;background:linear-gradient(rgba(255,255,255,.34),rgba(255,255,255,.34)) center 5px/calc(100% - 34px) 11px no-repeat,linear-gradient(#ff8a6a,#ee2f62);
 border-radius:999px;box-shadow:0 0 0 3.500px #fff,0 8px 0 2px #7a1238,0 14px 22px rgba(10,2,30,.45)}
.gs-overlay.gs-start-gate .gs-label{padding:18px 34px 17px;margin-bottom:calc(var(--gs-safe-bottom,0px)*.7 + 58px)}
.gs-overlay.gs-start-gate .gs-link{opacity:.92;bottom:calc(var(--gs-safe-bottom,0px)*.7 + 4px)}
.gs-overlay.gs-resume{background:rgba(20,8,50,.78)}
.gs-overlay.gs-resume .gs-actions button{font:800 18px/1.1 "Hiragino Maru Gothic ProN","Hiragino Sans",system-ui,sans-serif;min-height:52px;min-width:130px;padding:0 20px}
.gs-overlay.gs-resume .gs-label{background:linear-gradient(#ff8a6a,#ee2f62);box-shadow:0 0 0 3.500px #fff,0 8px 0 2px #7a1238}
.gy-ui{position:absolute;inset:0;z-index:10;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:12px;
 padding:0 14px calc(var(--gs-safe-bottom,0px)*.7 + 16px)}
.gy-ui[hidden]{display:none}
.gy-row{display:flex;gap:12px;justify-content:center;width:100%;max-width:400px}
.gy-btn{white-space:nowrap;pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;
 min-height:52px;padding:13px 20px;display:inline-flex;align-items:center;justify-content:center;gap:8px;animation:gy-in .28s cubic-bezier(.2,1.500,.5,1) backwards}
.gy-btn:active{transform:translateY(5px);box-shadow:0 0 0 3.500px #fff,0 3px 0 2px #7a1238}
.gy-big{font-size:28px;min-height:68px;width:100%;max-width:330px}
.gy-blue{background:linear-gradient(rgba(255,255,255,.3),rgba(255,255,255,.3)) center 5px/calc(100% - 30px) 9px no-repeat,linear-gradient(#7fd4ff,#3a7bf0);text-shadow:0 2px 0 #1c3b8c,1px 1px 0 #1c3b8c,-1px 1px 0 #1c3b8c;box-shadow:0 0 0 3px #fff,0 6px 0 2px #1d2f78;font-size:19px;flex:1}
.gy-blue:active{box-shadow:0 0 0 3px #fff,0 2px 0 2px #1d2f78}
.gy-way{min-height:60px;font-size:22px;border-radius:26px;padding:10px 6px}
.gy-way small{font-size:14px;letter-spacing:0;text-shadow:none;color:#fff}
.gy-way b{font-size:16px;color:#ffe23f;text-shadow:0 1px 0 #1c3b8c}
.gy-day{flex-direction:column;align-items:flex-start;gap:2px;min-height:62px;width:100%;max-width:340px;border-radius:24px;padding:7px 16px;background:rgba(43,20,84,.94);box-shadow:0 0 0 3.500px #ffd23f,0 6px 0 2px #1d0f45;text-shadow:none;font-size:18px;color:#ffe27a}
.gy-day:active{box-shadow:0 0 0 3.500px #fff,0 2px 0 2px #1d0f45}
.gy-day span{display:flex;width:100%;justify-content:space-between;align-items:center;gap:8px}
.gy-day small{font-size:14px;color:#fff;letter-spacing:0}
.gy-day b{font-size:19px;color:#fff}
.gy-day i{font-style:normal;font-size:13px;color:#fff;background:#e2264d;border-radius:12px;padding:4px 10px}
.gy-row .gy-third{font-size:17px;padding:10px 6px;min-height:52px;flex:1 1 0}
.gy-btn:disabled{opacity:.5}
.gy-new{outline:4px solid #ffe23f;outline-offset:4px;animation:gy-in .28s backwards,gy-glow 1.1s ease-in-out .3s infinite}
.gy-plain{background:rgba(24,12,60,.72);text-shadow:none;box-shadow:0 0 0 2px rgba(255,255,255,.5) inset;font-size:14px;white-space:nowrap;min-height:46px;padding:8px 6px;flex:1}
.gy-plain:active{box-shadow:0 0 0 2px #fff inset}
.gy-plain[aria-pressed=false]{opacity:.55}
.gy-skip{position:absolute;left:calc(var(--gs-col-x,0px) + 14px);top:calc(var(--gs-safe-top,0px) + 8px);flex:none;padding:8px 20px}
@keyframes gy-in{from{transform:scale(.6);opacity:0}}
@keyframes gy-glow{50%{outline-color:#fff;outline-offset:7px}}
html.gs-frozen .gy-btn{animation:none!important}
@media (max-height:600px){.gy-big{min-height:60px;font-size:26px}.gy-ui{gap:11px}.gs-overlay.gs-start-gate .gs-label{margin-bottom:54px}}
@media (max-width:340px){.gy-row{gap:9px}.gy-blue{font-size:17px}.gy-plain{font-size:13px;padding:8px 6px}}
@media (prefers-reduced-motion:reduce){.gy-btn,.gy-new{animation:none}}
`;

export function installStyle(): void {
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.appendChild(s);
}

interface ButtonSpec { label: string; cls: string; onTap: () => void; html?: string; pressed?: boolean; aria?: string; off?: boolean }
/** One panel of buttons; showing it again replaces what was there. */
export class Buttons {
  readonly el = document.createElement('div');
  private readonly armed = new Armed(this.el);
  constructor(parent: HTMLElement) {
    this.el.className = 'gy-ui';
    this.el.hidden = true;
    parent.appendChild(this.el);
  }
  hide(): void {
    this.el.hidden = true;
    this.el.replaceChildren();
  }
  /** `still`: they are there already, and only change. */
  show(rows: ButtonSpec[][], still = false): void {
    let i = 0;
    this.el.replaceChildren(...rows.filter((r) => r.length).map((r) => {
      const row = document.createElement('div');
      row.className = 'gy-row';
      for (const b of r) {
        const e = document.createElement('button');
        e.type = 'button';
        e.className = `gy-btn ${b.cls}`;
        if (b.html) e.innerHTML = b.html; else e.textContent = b.label;
        e.setAttribute('aria-label', b.aria ?? b.label);
        if (b.pressed !== undefined) e.setAttribute('aria-pressed', String(b.pressed));
        if (b.off) e.disabled = true;
        if (still) e.style.animation = 'none'; else e.style.animationDelay = `${i++ * 0.035}s`;
        e.addEventListener('click', b.onTap);
        row.appendChild(e);
      }
      return row;
    }));
    this.el.hidden = false;
    if (!still) this.rest();
  }
  /** Something that lay over them has gone: a double tap on it must not reach them. */
  rest(): void {
    this.armed.rest();
  }
}

function wash(ctx: Ctx, a: Art, t: number): void {
  a.far.drawStatic(ctx);
  a.far.drawSky(ctx, t);
  a.far.drawStrings(ctx, t, false);
}
function logo(ctx: Ctx, a: Art, W: number, y: number, s: number, t: number): void {
  const [l1, l2] = titleLines();
  a.text.draw(ctx, l1, W * 0.43, y, s, { style: 'gold', t, wave: 4, maxW: W - 56 });
  a.text.draw(ctx, l2, W * 0.54, y + s * 1.1, s * 1.14, { style: 'pink', t: t + 1, wave: 4, maxW: W - 48 });
}

/** One picture tells the game: friends squeezed in the cord, and one of them shooting out of it. */
export function drawTitle(ctx: Ctx, a: Art, v: View, t: number, best: number, snow = false): void {
  const W = v.fullW, H = v.fullH, top = v.oy / v.k;
  const { cast, fx } = a;
  wash(ctx, a, t);
  const room = H - top;
  const u = Math.min(W / 375, room / 600, 1.25);
  const s = Math.min(100, W * 0.25, room * 0.14);
  logo(ctx, a, W, top + Math.max(s * 0.78, room * 0.115), s, t);
  const by = H - 122, cx = W * 0.42, cy = by - 100 * u, rx = 138 * u, ry = 66 * u;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(fx.glows[1]!, cx - rx * 1.5, cy - ry * 2.6, rx * 3, ry * 4.8); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const loop: P2[] = [];
  for (let i = 0; i <= 44; i++) { const q = -0.55 + (i / 44) * TAU * 0.97; loop.push([cx + Math.cos(q) * rx + Math.sin(q * 3 + t * 2) * 3, cy + 18 * u + Math.sin(q) * ry + Math.cos(q * 2 + t * 2.4) * 2.5]); }
  drawRope(ctx, loop.slice(22), t, { width: 8 * u, mood: 'go' });
  const bob = Math.sin(t * 2.6) * 8 * u, fr = (room < 640 ? 50 : 56) * u, fxp = Math.min(W - fr * 1.75, W * 0.68), fyp = cy - (room < 640 ? 88 : 126) * u + bob;
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = '#ff7a5a';
  for (let i = 0; i < 9; i++) {
    const q = (k: number): P2 => [fxp + (cx - fxp) * k, fyp + (cy - 6 * u - fyp) * k + Math.sin(k * Math.PI) * 24 * u];
    ctx.globalAlpha = 0.5 * (1 - i / 9); ctx.lineWidth = fr * 1.15 * (1 - i / 9);
    ctx.beginPath(); ctx.moveTo(...q(i / 9)); ctx.lineTo(...q((i + 1) / 9)); ctx.stroke();
  }
  ctx.globalAlpha = 0.7; ctx.drawImage(fx.glows[0]!, fxp - fr * 2.2, fyp - fr * 2.2, fr * 4.4, fr * 4.4); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const sq = (Math.sin(t * 3.4) + 1) / 2;
  const hero = (sp: number, mood: 'lean' | 'wow', x: number, y: number, r: number, i: number, rot = 0): void => {
    ctx.fillStyle = 'rgba(20,4,40,.35)'; ctx.beginPath(); ctx.ellipse(x, y + r * 1.05, r * 1.05, r * 0.26, 0, 0, TAU); ctx.fill();
    const q = Math.sin(t * 6.4 + i * 2.6) * 0.035;
    cast.draw(ctx, sp, mood, x, y, r, t, { acc: true, sx: 1 + q, sy: 1 - q, phase: i * 1.7, rot });
  };
  hero(3, 'lean', cx - (84 - sq * 9) * u, cy + 6 * u, 37 * u, 3, 0.16);
  hero(2, 'lean', cx + (84 - sq * 9) * u, cy + 6 * u, 37 * u, 2, -0.16);
  hero(1, 'wow', cx, cy + 22 * u, 39 * u, 1);
  drawRope(ctx, loop.slice(0, 23), t, { width: 8 * u, mood: 'go' });
  cast.draw(ctx, 0, 'fly', fxp, fyp, fr, t, { acc: true, rot: 0.2 + Math.sin(t * 5) * 0.05, sx: 1.03, sy: 0.97 });
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5;
  for (const q of [2.0, 2.45, 2.9]) { ctx.beginPath(); ctx.moveTo(fxp + Math.cos(q) * fr * 1.3, fyp + Math.sin(q) * fr * 1.3); ctx.lineTo(fxp + Math.cos(q) * fr * 1.72, fyp + Math.sin(q) * fr * 1.72); ctx.stroke(); }
  if (snow) drawSnow(ctx, W, H, t);
  if (best) a.text.draw(ctx, 'さいこう ' + fmt(best), W * 0.3, fyp - 18 * u, 19, { style: 'white', maxW: W * 0.46 });
}

export function drawMenu(ctx: Ctx, a: Art, v: View, t: number, best: number, free: number, snow = false): void {
  const W = v.fullW, H = v.fullH, top = v.oy / v.k;
  wash(ctx, a, t);
  const room = H - top - free; // `free`: what the buttons need
  const y = H - free - Math.min(46, room * 0.14), r = Math.min(34, room * 0.115);
  // the logo keeps 24 px of air above what stands below it
  const under = (best ? y - r * 2.95 - 12 : y - r * 2.6) - 24, s = Math.max(30, Math.min(76, W * 0.2, (under - top) / 2.68));
  logo(ctx, a, W, top + s * 0.95, s, t);
  for (let i = 0; i < 4; i++) {
    const h = Math.abs(Math.sin(t * 3.4 + i * 0.8)), x = W / 2 + (i - 1.5) * r * 2.35;
    ctx.fillStyle = 'rgba(20,4,40,.35)'; ctx.beginPath(); ctx.ellipse(x, y + r * 1.05, r * (1 - h * 0.25), r * 0.25, 0, 0, TAU); ctx.fill();
    a.cast.draw(ctx, i, h > 0.8 ? 'fly' : 'idle', x, y - h * r * 0.5, r, t, { acc: true, phase: i * 1.3, sy: 1 + (h - 0.5) * 0.08, sx: 1 - (h - 0.5) * 0.06 });
  }
  if (snow) drawSnow(ctx, W, H, t);
  if (best) a.text.draw(ctx, 'さいこう ' + fmt(best), W / 2, y - r * 2.95, 20, { style: 'white', maxW: W - 60 });
}

// ------------------------------------------------------------ the result
export interface ResultInfo {
  best: number; newBest: boolean;
  /** Way of the shrine at the start. */
  way?: number;
  /** Presents this game has brought, and the one that comes next. */
  earned: readonly Item[];
  next: ReturnType<typeof nextItem>;
  wear: readonly (string | null)[];
  /** It was the festival of a day. */
  day?: { name: string; stamps: number; /** The first time that day. */ stamped: boolean };
  snow?: boolean;
  /** Where the card of the present lies, for a finger. */
  card?: { x: number; y: number; w: number; h: number };
}
/** What the goal of a stage counts, as said on the result. */
const UNIT: Partial<Record<Goal['type'], string>> = { pop: 'ひき', wake: 'ひき', parade: 'ひき', giant: 'ひき', balloon: 'こ', light: 'こ' };

export function drawResult(ctx: Ctx, a: Art, v: View, s: State, info: ResultInfo, age: number, free: number): void {
  const W = v.fullW, H = v.fullH, top = v.oy / v.k;
  const { text, cast, fx } = a;
  const run = s.mode === 'run', mode = s.mode as StageMode;
  wash(ctx, a, age);
  ctx.fillStyle = 'rgba(16,6,44,.5)'; ctx.fillRect(0, 0, W, H);
  fx.drawSky(ctx, 0);
  if (info.snow) drawSnow(ctx, W, H, age, 0.55);
  const room = H - top - free, at = (u: number): number => top + room * u;
  const f = Math.min(1.2, room / 400);
  delete info.card;
  const goal = s.cfg.goal, left = goalLeft(s);
  const near = !s.win && goal && (goal.n > 12 ? left <= goal.n * 0.12 : left === 1 && goal.n > 1);
  const happy = s.win;
  if (!run) text.draw(ctx, s.win ? 'クリア！' : near ? 'おしい！' : 'ざんねん…', W / 2, at(0.1), 50 * f, { style: happy ? 'gold' : 'sky', age, t: age, wave: happy ? 3 : 0, maxW: W - 130 });

  const k = Math.min(1, age / 0.9), e = 1 - (1 - k) ** 3;
  const r = (run ? 21.5 : 27) * f, cy = at(run ? 0.545 : 0.885);
  if (run) {
    text.draw(ctx, 'おしまい！', W / 2, at(0.07), 34 * f, { style: 'gold', age, t: age, wave: 3, maxW: W - 130 });
    ctx.save(); ctx.translate(W / 2, at(0.19)); ctx.globalAlpha = 0.45; sunburst(ctx, 280 * f, age * 0.4, false); ctx.restore(); ctx.globalAlpha = 1;
    text.draw(ctx, fmt(s.score * e), W / 2, at(0.19), 56 * f * (1 + Math.sin(k * Math.PI) * 0.12), { style: 'white', fix: Math.min(66, 56 * f), maxW: W - 40 });
    let q = 0;
    while (q + 1 < RANKS.length && s.score >= RANKS[q + 1]![0]) q++;
    if (age > 0.3) {
      const next = RANKS[q + 1], { day } = info;
      text.draw(ctx, day ? day.name : RANKS[q]![1], W / 2, at(0.302), 27 * f, { style: 'pink', age: age - 0.3, maxW: W - 60 });
      const [line, st]: [string, 'gold' | 'white'] = info.newBest ? [day ? 'きょうの さいこう！' : 'しんきろく！', 'gold']
        : day ? [`きょうの さいこうまで あと ${fmt(info.best - s.score + 1)}`, 'white']
        : next && next[0] - s.score < info.best - s.score + 1 ? [`「${next[1]}」まで あと ${fmt(next[0] - s.score)}`, 'white'] : [`さいこうまで あと ${fmt(info.best - s.score + 1)}`, 'white'];
      text.draw(ctx, line, W / 2, at(0.37), (st === 'gold' ? 21 : 17) * Math.max(0.95, f), { style: st, maxW: W - 36 });
      if (day) stamp(ctx, 44, at(0.1), Math.min(31, 30 * f), day.stamps, day.stamped ? age - 0.8 : 9);
    }
    const w = Math.min(343, W - 24), h = room * 0.335;
    info.card = { x: (W - w) / 2, y: at(0.645), w, h };
    gift(ctx, a, info, info.card, age);
  } else {
    const n = goal!.n, done = n - left, unit = UNIT[goal!.type] ?? 'かい';
    text.draw(ctx, nameOf(mode), W / 2, at(0.235), 22, { style: 'white', maxW: W - 60 });
    if (s.win) {
      const st = starsOf(s);
      for (let i = 0; i < 3; i++) star(ctx, W / 2 + (i - 1) * 78 * f, at(0.375) + (i === 1 ? -9 : 6), (i === 1 ? 37 : 31) * f * pop(age - 0.25 - i * 0.16), i < st, age);
      text.draw(ctx, fmt(s.score * e), W / 2, at(0.555), 40 * f, { style: 'white', maxW: W - 60 });
      if (st < 3) text.draw(ctx, `なわを ${starRopes(mode)[st - 1]}ほん のこすと ★${st + 1}`, W / 2, at(0.665), 18, { style: 'white', maxW: W - 40 });
    } else {
      // how much was missing, and one thing to do about it
      text.draw(ctx, goal!.type === 'carry' ? 'もう すこし！' : `あと ${left}${unit}`, W / 2, at(0.335), 44 * f, { style: 'gold', age, maxW: W - 50 });
      const bw = W - 110, by = at(0.44), u = goal!.type === 'carry' ? goalShare(s, info.way ?? 1) : done / n;
      ctx.fillStyle = 'rgba(16,8,44,.8)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(55, by - 10, bw, 20, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.roundRect(59, by - 6, Math.max(12, (bw - 8) * u * e), 12, 6); ctx.fill();
      const cw = Math.min(330, W - 24), ch = 104, y0 = at(0.51);
      ctx.fillStyle = 'rgba(43,20,84,.94)'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.roundRect((W - cw) / 2, y0, cw, ch, 24); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(W / 2, y0 + 39); stagePic(a, mode)(ctx, age); ctx.restore();
      text.draw(ctx, tipOf(mode), W / 2, y0 + 82, TIP_SIZE, { style: 'white', maxW: cw - 20 });
    }
  }
  if (!run && info.earned.length) {
    const w = Math.min(343, W - 24);
    info.card = { x: (W - w) / 2, y: at(0.79), w, h: 74 };
    gift(ctx, a, info, info.card, age);
    fx.drawGround(ctx, 0);
    return;
  }
  const n = 4;
  for (let i = 0; i < n; i++) {
    const h = happy ? Math.abs(Math.sin(age * 5 + i * 0.7)) : 0, x = W / 2 + (i - (n - 1) / 2) * r * 2.4;
    ctx.fillStyle = 'rgba(20,4,40,.4)'; ctx.beginPath(); ctx.ellipse(x, cy + r * 1.05, r * (1 - h * 0.3), r * 0.25, 0, 0, TAU); ctx.fill();
    cast.draw(ctx, i, happy ? (h > 0.4 ? 'fly' : 'idle') : i === Math.floor(age / 1.3) % 4 ? 'wow' : 'dizzy', x, cy - h * r * 0.6, r, age, { acc: true, phase: i, sx: 1 - (h - 0.4) * 0.08, sy: 1 + (h - 0.4) * 0.1 });
  }
  fx.drawGround(ctx, 0);
}

/** The present: the one that has just come, or the shape of the next and how far it is. */
function gift(ctx: Ctx, a: Art, info: ResultInfo, c: { x: number; y: number; w: number; h: number }, age: number): void {
  const { text, cast } = a, got = info.earned[0], { next } = info, tall = c.h > 100;
  const born = got ? pop(age - 0.7) : 1;
  if (born <= 0.02) return;
  ctx.save();
  ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.scale(born, born); ctx.translate(-c.w / 2, -c.h / 2);
  ctx.fillStyle = 'rgba(43,20,84,.94)'; ctx.strokeStyle = got ? '#ffd23f' : '#9a86d8'; ctx.lineWidth = got ? 4.5 : 3;
  ctx.beginPath(); ctx.roundRect(0, 0, c.w, c.h, 24); ctx.fill(); ctx.stroke();
  const p = Math.min(78, c.h - 14), px = 12 + p / 2, py = tall ? c.h * 0.56 : c.h / 2, mid = (p + 22 + c.w - 8) / 2, room = c.w - p - 34;
  ctx.fillStyle = got ? 'rgba(255,210,63,.2)' : 'rgba(12,4,36,.5)'; ctx.beginPath(); ctx.roundRect(px - p / 2, py - p / 2, p, p, 18); ctx.fill();
  if (got) {
    // whoever wears it shows it
    const sp = Math.max(0, info.wear.indexOf(got.id)), hop = Math.abs(Math.sin(age * 5));
    cast.draw(ctx, sp, 'fly', px, py + p * 0.14 - hop * 5, p * 0.31, age, { acc: got.id, phase: 1 });
  } else if (next) cast.wardrobe.icon(ctx, next.item.id, px, py + Math.sin(age * 2.4) * 2, p / 66, true);
  else cast.wardrobe.icon(ctx, 'hiyoko', px, py, p / 66);
  const bar = (y: number, part: number): void => {
    const w = room - 6, x = mid - w / 2;
    ctx.fillStyle = 'rgba(12,4,36,.85)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x, y - 7, w, 14, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.roundRect(x + 3, y - 4, Math.max(8, (w - 6) * part * Math.min(1, Math.max(0, (age - 0.4) / 0.6))), 8, 4); ctx.fill();
  };
  const more = info.earned.length - 1, name = got && got.name + (more > 0 ? ` ほか ${more}こ` : '');
  if (tall) {
    text.draw(ctx, got ? 'あたらしい おみやげ！' : next ? 'つぎの おみやげ' : 'おみやげ ぜんぶ！', got ? c.w / 2 : mid, c.h * (got ? 0.165 : 0.24), got ? 23 : 21, { style: got ? 'gold' : 'white', maxW: got ? c.w - 24 : room });
    if (got) text.draw(ctx, name!, mid, c.h * 0.42, 20, { style: 'white', maxW: room });
    if (next) {
      text.draw(ctx, `${got ? 'つぎまで ' : ''}あと ${fmt(next.left)}ぽん`, mid, c.h * (got ? 0.635 : 0.52), got ? 16 : 25, { style: got ? 'white' : 'gold', maxW: room });
      bar(c.h * 0.82, next.part);
    } else if (!got) text.draw(ctx, 'ありがとう！', mid, c.h * 0.58, 22, { style: 'gold', maxW: room });
  } else if (got) {
    text.draw(ctx, 'あたらしい おみやげ！', mid, c.h * 0.3, 19, { style: 'gold', maxW: room });
    text.draw(ctx, name!, mid, c.h * 0.68, 18, { style: 'white', maxW: room });
  }
  ctx.restore();
}

/** はんこ: a red seal with the number of days; a new one comes down with a thump. */
function stamp(ctx: Ctx, x: number, y: number, r: number, n: number, age: number): void {
  if (age <= 0) return;
  const u = Math.min(1, age / 0.16), k = 1 + (1 - u) * 1.6;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.2); ctx.scale(k, k); ctx.globalAlpha = u;
  ctx.fillStyle = '#fff3e0'; ctx.strokeStyle = '#e2264d'; ctx.lineWidth = r * 0.13;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.stroke();
  // plain red letters, as a seal has them
  ctx.fillStyle = '#d81f45'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 ${r * 0.4}px ${FACE}`; ctx.fillText('はんこ', 0, -r * 0.36);
  ctx.font = `800 ${r * 0.66}px ${FACE}`; ctx.fillText(`${n}こ`, 0, r * 0.2, r * 1.4);
  ctx.restore();
}
const pop = (t: number): number => { const u = Math.max(0, Math.min(1, t / 0.22)); return u * (2 - u) + Math.sin(u * Math.PI) * 0.3; };

function star(ctx: Ctx, x: number, y: number, r: number, on: boolean, t: number): void {
  if (r < 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(on ? Math.sin(t * 2 + x) * 0.08 : 0);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU - Math.PI / 2, d = i % 2 ? r * 0.52 : r; ctx.lineTo(Math.cos(q) * d, Math.sin(q) * d); }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = on ? '#8a3a00' : '#4a3a78'; ctx.lineWidth = 9; ctx.stroke();
  ctx.strokeStyle = on ? '#fff' : '#8d7fc0'; ctx.lineWidth = 4; ctx.stroke();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, on ? '#fff6a8' : '#3a2a68'); g.addColorStop(1, on ? '#ffac1f' : '#2c1e54');
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
}
