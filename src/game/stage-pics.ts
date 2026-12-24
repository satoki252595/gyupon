/**
 * stage-pics: the one small picture of every stage, for its card, for the tip after a loss, and
 * (a single piece) for the goal on the strip. Written as a row of things, about 280 x 46.
 */
import { drawRope } from '../art/effects';
import { goalValue, type Goal, type State, type StageMode } from '../sim/rules';
import { needSign, sign } from './board';
import type { Art } from './view';

type Ctx = CanvasRenderingContext2D;
interface Item { w: number; draw: (ctx: Ctx, a: Art, x: number, t: number) => void }
type Pic = (ctx: Ctx, age: number) => void;

const who = (c: number, mood: 'fly' | 'idle' | 'squish' | 'wow' = 'fly', r = 14): Item => ({ w: r * 2.3, draw: (ctx, a, x, t) => a.cast.draw(ctx, c, mood, x, 0, r, t, { phase: x }) });
const piece = (what: string, k = 0.72, w = 44, y = 0): Item => ({ w, draw: (ctx, a, x, t) => a.pieces.draw(ctx, what, x, y, k * (1 + Math.sin(t * 6) * 0.03)) });
const go: Item = { w: 30, draw: (ctx, a, x, t) => void a.text.draw(ctx, '→', x + Math.sin(t * 8) * 2, 0, 24, { style: 'white' }) };
/** An arrow that bounces off a wall. */
const bent: Item = { w: 52, draw: (ctx, _a, x) => {
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.fillStyle = '#8ee8ff'; ctx.beginPath(); ctx.roundRect(x - 18, -22, 36, 6, 3); ctx.fill();
  for (const [w, c] of [[8, '#3a1238'], [4, '#fff']] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - 22, 14); ctx.lineTo(x, -11); ctx.lineTo(x + 20, 10); ctx.moveTo(x + 21, -2); ctx.lineTo(x + 20, 10); ctx.lineTo(x + 8, 9); ctx.stroke(); }
} };
const mark = (what: 'no' | 'yes' | 'heart', w = 26): Item => ({ w, draw: (ctx, _a, x) => sign(ctx, what, x, 0, 11) });
const txt = (s: string, w: number): Item => ({ w, draw: (ctx, a, x) => void a.text.draw(ctx, s, x, 1, 26, { style: 'gold' }) });
const nut: Item = { w: 40, draw: (ctx, a, x, t) => a.guests.draw(ctx, 'chestnut', x, 0, 0.72, Math.sin(t * 9) * 0.08) };
const bell: Item = { w: 42, draw: (ctx, a, x, t) => a.guests.draw(ctx, 'bell', x, 0, 0.75, Math.sin(t * 9) * 0.25) };
const gap = (w: number): Item => ({ w, draw: () => undefined });
/** A gate, side by side with what comes through it. */
const gate = (c: number): Item => ({ w: 58, draw: (ctx, a, x) => {
  ctx.lineCap = 'round';
  for (const [w, col] of [[9, '#3a1238'], [5, c < 0 ? '#ffcf3d' : '#ff5340']] as const) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - 21, -18); ctx.lineTo(x + 21, -18); ctx.stroke(); }
  for (const s of [-1, 1]) { a.pieces.draw(ctx, 'post', x + s * 19, 21, 0.86); a.pieces.draw(ctx, `tag-${c}`, x + s * 24, -8, 0.6); }
} });
/** Three of one kind tied together. */
const tied = (c: number): Item => ({ w: 74, draw: (ctx, a, x, t) => {
  for (let i = -1; i <= 1; i++) a.cast.draw(ctx, c, 'squish', x + i * 20, i ? 3 : -4, 11, t, { phase: i });
  const P: [number, number][] = []; for (let i = 0; i < 18; i++) { const q = (i / 18) * Math.PI * 2; P.push([x + Math.cos(q) * 34, Math.sin(q) * 20]); }
  drawRope(ctx, P, t, { closed: true, width: 3.6, mood: 'go' });
} });
const sleepy = (c: number, w = 44): Item => ({ w, draw: (ctx, a, x, t) => { a.cast.draw(ctx, c, 'blink', x, 4, 14, t); a.pieces.draw(ctx, 'nightcap', x, -10, 0.6); } });
const lamp = (c: number, lit: boolean, w = 40): Item => ({ w, draw: (ctx, a, x, t) => { a.pieces.draw(ctx, `${lit ? 'lit' : 'lamp'}-${c}`, x, 0, 0.8); a.cast.draw(ctx, c, lit ? 'fly' : 'idle', x, 0, 7.5, t); } });
const boss = (what: string): Item => ({ w: 58, draw: (ctx, a, x, t) => a.pieces.draw(ctx, what, x, 0, 0.55, Math.sin(t * 5) * 0.08) });
const belly = (c: number): Item => ({ w: 58, draw: (ctx, a, x, t) => { a.pieces.draw(ctx, 'daruma', x, 0, 0.55); a.cast.draw(ctx, c, 'idle', x, 12, 6.5, t); } });
const shrine = piece('mikoshi', 0.52, 56, 4), house = piece('home', 0.62, 46), drum = piece('drum', 0.72, 44), balloon = piece('balloon', 0.7, 40, 4);

const ROWS: Record<StageMode, Item[]> = {
  s1: [who(0), go, who(0, 'idle'), who(0, 'idle'), mark('heart')], s2: [who(1), go, bell], s3: [who(1), go, who(1, 'wow', 21)],
  n1_1: [who(0), go, balloon, go, who(1, 'wow'), who(2, 'wow')],
  n1_2: [who(0), bent, who(0, 'idle'), mark('heart')],
  n1_3: [who(1), go, drum, go, who(1)],
  n1_4: [who(0), go, who(0, 'idle'), who(0, 'idle'), who(0, 'idle'), txt('×16', 62)],
  n1_5: [who(1, 'squish', 10), who(2, 'squish', 10), who(1, 'squish', 10), who(2, 'squish', 10), who(1, 'squish', 10), go, nut, balloon],
  n1_6: [who(0), go, gate(-1), txt('×2', 46)],
  n1_7: [who(2), go, drum, go, who(2, 'idle'), mark('heart')],
  n1_8: [who(1), go, belly(1), mark('yes')],
  n2_1: [who(2), go, sleepy(2), go, who(2, 'wow', 17)],
  n2_2: [tied(1), gap(10), who(1), go, mark('heart'), mark('heart')],
  n2_3: [who(1), go, lamp(1, false), go, lamp(1, true)],
  n2_4: [who(0), go, drum, go, balloon],
  n2_5: [who(0), go, gate(0), txt('×2', 46)],
  n2_6: [who(1), go, who(1, 'wow'), who(1, 'wow'), who(1, 'wow'), who(1, 'wow'), mark('heart')],
  n2_7: [sleepy(0), sleepy(1), sleepy(2), sleepy(3), nut],
  n2_8: [bent, boss('ghost'), mark('yes'), gap(8), go, boss('ghost-nya'), mark('no')],
  n3_1: [who(0), go, shrine, go, house],
  n3_2: [who(0, 'squish'), who(0, 'squish'), gap(6), go, who(0), who(0)],
  n3_3: [lamp(0, true), lamp(1, true), lamp(2, true), lamp(3, true)],
  n3_4: [who(1, 'squish', 10), who(2, 'squish', 10), who(1, 'squish', 10), who(2, 'squish', 10), who(1, 'squish', 10), go, nut, go, shrine],
  n3_5: [who(0), go, gate(-1), go, who(0, 'wow', 20)],
  n3_6: [who(2), go, drum, go, bell],
  n3_7: [shrine, go, drum, go, house],
  n3_8: [who(0), mark('heart'), boss('thunder'), mark('yes'), gap(8), go, boss('thunder'), mark('no')],
};

export const stagePic = (a: Art, m: StageMode, room = 284): Pic => (ctx, t) => {
  const row = ROWS[m], w = row.reduce((n, i) => n + i.w, 0), k = Math.min(1, room / w);
  ctx.save();
  ctx.scale(k, k);
  let x = -w / 2;
  for (const i of row) { i.draw(ctx, a, x + i.w / 2, t); x += i.w; }
  ctx.restore();
};

/** What is counted, as one small picture around (x, y), about 26 px wide. */
export function goalIcon(ctx: Ctx, a: Art, g: Goal, s: State | null, x: number, y: number, t: number): void {
  const p = (what: string, k: number, dy = 0): void => a.pieces.draw(ctx, what, x, y + dy, k);
  const c = s?.props.find((q) => q.t === 'boss');
  switch (g.type) {
    case 'balloon': p('balloon', 0.5, 4); break;
    case 'drum': p('drum', 0.46); break;
    case 'gate': p('tag--1', 1.1); break;
    case 'wake': a.cast.draw(ctx, 2, 'blink', x, y + 3, 10, t); p('nightcap', 0.46, -7); break;
    case 'light': p('lit-1', 0.56); a.cast.draw(ctx, 1, 'idle', x, y, 5.5, t); break;
    case 'carry': p('mikoshi', 0.36, 2); break;
    case 'boss': p(c?.need === 'bounce' ? 'ghost' : c?.need === 'pal' ? 'thunder' : 'daruma', 0.33); break;
    case 'parade': a.cast.draw(ctx, 1, 'fly', x, y, 11, t); break;
    case 'gang': case 'twin': for (const q of g.type === 'gang' ? [-7, 7, 0] : [-6, 6]) a.cast.draw(ctx, 0, 'fly', x + q, y + (q ? 2 : -3), 8, t); break;
    case 'bank': needSign(ctx, 'bounce', x, y); break;
    case 'combo': a.text.draw(ctx, `×${g.mult ?? 16}`, x + 2, y, 18, { style: 'gold', maxW: 34 }); break;
    case 'bell': a.guests.draw(ctx, 'bell', x, y, 0.5); break;
    case 'giant': a.cast.draw(ctx, 0, 'wow', x, y + 1, 15, t); break;
    case 'smash': a.guests.draw(ctx, 'chestnut', x, y, 0.45); break;
    default: a.cast.draw(ctx, 0, 'fly', x, y, 11, t);
  }
}
/** Share of the way done, 0..1: for carrying, how near the house the shrine is. */
export function goalShare(s: State, start: number): number {
  const g = s.cfg.goal!;
  if (g.type !== 'carry') return Math.min(1, goalValue(s) / g.n);
  if (s.prog.carry >= g.n) return 1;
  const m = s.props.find((p) => p.t === 'mikoshi'), h = s.props.find((p) => p.t === 'shrine');
  return m && h ? Math.max(0, Math.min(0.96, 1 - Math.max(0, Math.hypot(m.x - h.x, m.y - h.y) - h.r) / start)) : 0;
}
