/**
 * zukan: 「ずかん」, the sixteen presents and the four friends who wear them. Tap a friend, tap a
 * present: it is worn; tap it again: it is off. Nothing to confirm and nothing to save. What has not
 * come yet stands there as its shape and says how it is earned. Real buttons over the canvas.
 */
import { CAST } from '../art/cast';
import { Armed } from './arm';
import { dress, dressAll, itemOf, ITEMS, nextItem, type Dex } from './dex';
import { fmt } from './hud';
import type { Art, View } from './view';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
interface Box { x: number; y: number; w: number; h: number }

const CSS = `
.gy-dex{position:absolute;inset:0;z-index:9;pointer-events:none}
.gy-dex[hidden]{display:none}
.gy-dex button{position:absolute;border:0;padding:0;background:none;border-radius:20px;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer;color:transparent;font-size:1px;overflow:hidden}
.gy-dex button:focus-visible{outline:4px solid #fff}
`;

/** Where everything lies, in the units of the world, for a page `H` high that starts at `top`. */
export function dexLayout(top: number, H: number): { friends: Box[]; cells: Box[]; back: Box; all: Box; panel: Box } {
  const room = H - top, k = Math.min(1.25, Math.max(0.92, room / 549)), shelf = top + 54, sh = 116 * k;
  const ph = 78, py = H - ph - 14, gy = shelf + sh + 10, gap = 7, ch = Math.min(86, (py - 10 - gy - gap * 3) / 4), pad = (py - 10 - gy - ch * 4 - gap * 3) / 2;
  return {
    friends: Array.from({ length: 4 }, (_, i) => ({ x: 14 + i * 87, y: shelf, w: 86, h: sh })),
    cells: ITEMS.map((_, i) => ({ x: 14 + (i % 4) * 88, y: gy + pad + Math.floor(i / 4) * (ch + gap), w: 83, h: ch })),
    back: { x: 10, y: top + 4, w: 46, h: 46 },
    panel: { x: 14, y: py, w: 347, h: ph },
    all: { x: 246, y: py + 14, w: 104, h: 50 },
  };
}

export class Zukan {
  private readonly el = document.createElement('div');
  private readonly armed = new Armed(this.el);
  private d: Dex | null = null;
  private L = dexLayout(0, 549);
  private friend = 0;
  private item = ITEMS[0]!.id;
  /** Not looked at yet: they carry a dot until they are tapped. */
  private fresh = new Set<string>();
  /** Seconds since a friend was dressed. */
  private readonly hop = [9, 9, 9, 9];
  private last = 0;
  private onDress: () => void = () => undefined;

  constructor(parent: HTMLElement) {
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.appendChild(s);
    this.el.className = 'gy-dex';
    this.el.hidden = true;
    parent.appendChild(this.el);
  }

  /** `at`: the present to look at first. */
  show(d: Dex, v: View, at: string | null, onBack: () => void, onDress: (on: boolean) => void): void {
    this.d = d;
    this.fresh = new Set(d.fresh);
    this.item = at ?? d.fresh[0] ?? nextItem(d)?.item.id ?? ITEMS[0]!.id;
    const by = d.wear.indexOf(this.item);
    if (by >= 0) this.friend = by;
    this.onDress = () => { this.label(); onDress(d.wear[this.friend] === this.item); };
    const button = (name: string, f: () => void): HTMLButtonElement => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = name; b.addEventListener('click', f); return b; };
    this.el.replaceChildren(
      button('back', onBack),
      ...CAST.map((_, i) => button(`friend-${i}`, () => { this.friend = i; this.hop[i] = 0; const w = d.wear[i]; if (w) this.item = w; this.label(); })),
      ...ITEMS.map((it) => button(it.id, () => this.tap(it.id))),
      button('all', () => { dressAll(d, this.item); this.hop.fill(0); this.onDress(); }),
    );
    this.el.hidden = false;
    this.label();
    this.fit(v);
    this.armed.rest();
  }
  hide(): void {
    this.el.hidden = true;
    this.el.replaceChildren();
  }
  private tap(id: string): void {
    const d = this.d!;
    this.item = id;
    this.fresh.delete(id);
    if (!d.got.includes(id)) return this.label();
    dress(d, this.friend, id);
    this.hop[this.friend] = 0;
    this.onDress();
  }
  /** What a reader says; a pressed button is worn. */
  private label(): void {
    const d = this.d!;
    for (const b of this.el.children as unknown as Iterable<HTMLButtonElement>) {
      const id = b.dataset.id!, it = itemOf(id), i = id.startsWith('friend-') ? Number(id.slice(7)) : -1, got = d.got.includes(id);
      const say = it ? (got ? it.name : `まだ ${it.how}`) : i >= 0 ? `${CAST[i]!.name} ${itemOf(d.wear[i])?.name ?? 'なにも なし'}` : id === 'back' ? 'もどる' : 'みんなに';
      b.setAttribute('aria-label', say);
      b.textContent = say;
      if (it || i >= 0) b.setAttribute('aria-pressed', String(it ? got && d.wear[this.friend] === id : i === this.friend));
      if (id === 'all') b.disabled = !d.got.includes(this.item);
    }
  }
  fit(v: View): void {
    if (this.el.hidden) return;
    this.L = dexLayout(v.oy / v.k, v.fullH);
    const { friends, cells, back, all } = this.L;
    [back, ...friends, ...cells, all].forEach((b, i) => {
      const s = (this.el.children[i] as HTMLElement).style;
      s.left = `${b.x * v.k + v.ox}px`; s.top = `${b.y * v.k}px`; s.width = `${b.w * v.k}px`; s.height = `${b.h * v.k}px`;
    });
  }

  draw(ctx: Ctx, a: Art, v: View, t: number): void {
    const { d, L } = this;
    if (!d) return;
    const { text, cast } = a, dt = Math.min(0.1, Math.max(0, t - this.last));
    this.last = t;
    const W = v.fullW, top = v.oy / v.k;
    a.far.drawStatic(ctx);
    ctx.fillStyle = 'rgba(16,6,44,.62)'; ctx.fillRect(0, 0, W, v.fullH);
    ctx.save();
    ctx.translate(v.ox / v.k, 0);
    const box = (b: Box, r: number, fill: string, edge: string, w: number): void => { ctx.fillStyle = fill; ctx.strokeStyle = edge; ctx.lineWidth = w; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, r); ctx.fill(); if (w) ctx.stroke(); };
    // head
    const b = L.back, bx = b.x + b.w / 2, by = b.y + b.h / 2;
    ctx.fillStyle = 'rgba(24,12,60,.8)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(bx, by, 21, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx + 9, by); ctx.lineTo(bx - 8, by); ctx.moveTo(bx - 1, by - 8); ctx.lineTo(bx - 9, by); ctx.lineTo(bx - 1, by + 8); ctx.stroke();
    text.draw(ctx, 'ずかん', 158, top + 28, 29, { style: 'gold' });
    text.draw(ctx, `${d.got.length}/${ITEMS.length}`, 252, top + 30, 20, { style: 'white' });
    // the four friends
    const f0 = L.friends[0]!;
    box({ x: f0.x, y: f0.y, w: 347, h: f0.h }, 22, 'rgba(43,20,84,.8)', 'rgba(190,170,255,.45)', 2);
    L.friends.forEach((f, i) => {
      const on = i === this.friend, h = (this.hop[i] = this.hop[i]! + dt), jump = h < 0.45 ? Math.sin((h / 0.45) * Math.PI) : 0, r = Math.min(29, f.h * 0.235), x = f.x + f.w / 2, y = f.y + f.h * 0.52;
      if (on) box({ x: f.x + 2, y: f.y + 2, w: f.w - 4, h: f.h - 4 }, 20, 'rgba(255,210,63,.18)', '#ffd23f', 4);
      ctx.fillStyle = 'rgba(20,4,40,.4)'; ctx.beginPath(); ctx.ellipse(x, y + r * 1.05, r * (1 - jump * 0.3), r * 0.25, 0, 0, TAU); ctx.fill();
      const q = Math.sin(t * 5 + i * 1.7) * 0.03;
      cast.draw(ctx, i, h < 0.8 ? 'fly' : 'idle', x, y - jump * 12, r, t, { acc: d.wear[i] ?? null, phase: i * 1.3, sx: 1 + q - jump * 0.06, sy: 1 - q + jump * 0.08 });
      text.draw(ctx, CAST[i]!.name, x, f.y + f.h - 13, 14, { style: on ? 'gold' : 'white', maxW: f.w - 8 });
    });
    // the sixteen presents
    const mine = d.wear[this.friend];
    ITEMS.forEach((it, i) => {
      const c = L.cells[i]!, got = d.got.includes(it.id), sel = it.id === this.item, worn = got && mine === it.id;
      box(c, 16, worn ? '#6a3fb0' : got ? 'rgba(74,44,132,.95)' : 'rgba(28,14,64,.85)', worn ? '#ffd23f' : sel ? '#fff' : got ? 'rgba(190,170,255,.7)' : 'rgba(150,130,210,.35)', worn || sel ? 4 : 2);
      const k = Math.min(1.1, c.h / 60) * (sel ? 1.06 + Math.sin(t * 5) * 0.03 : 1);
      cast.wardrobe.icon(ctx, it.id, c.x + c.w / 2, c.y + c.h / 2, k, !got);
      if (got && this.fresh.has(it.id)) { ctx.fillStyle = '#ff3d6e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c.x + c.w - 9, c.y + 9, 6.5 + Math.sin(t * 6) * 0.8, 0, TAU); ctx.fill(); ctx.stroke(); }
      else if (worn) { ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#3a1238'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x + c.w - 11, c.y + 11, 8, 0, TAU); ctx.fill(); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(c.x + c.w - 14.5, c.y + 11); ctx.lineTo(c.x + c.w - 12, c.y + 14); ctx.lineTo(c.x + c.w - 7.5, c.y + 8); ctx.stroke(); }
    });
    // what it is, or how it comes
    const it = itemOf(this.item)!, got = d.got.includes(it.id), p = L.panel, mid = got ? p.x + 116 : p.x + p.w / 2, room = got ? 212 : p.w - 24;
    box(p, 22, 'rgba(43,20,84,.95)', '#ffd23f', 3);
    text.draw(ctx, got ? it.name : '？？？', mid, p.y + 26, 21, { style: got ? 'gold' : 'white', maxW: room });
    const how = got ? it.how.replace('もらえる', 'もらった') : it.how;
    text.draw(ctx, !got && it.pops && it.how.startsWith('ぽん') ? `${how} あと ${fmt(Math.max(1, it.pops - d.c.pops))}` : how, mid, p.y + 54, 15, { style: 'white', maxW: room });
    if (got) {
      const q = L.all;
      ctx.fillStyle = '#7a1238'; ctx.beginPath(); ctx.roundRect(q.x, q.y + 5, q.w, q.h - 5, 23); ctx.fill();
      const g = ctx.createLinearGradient(0, q.y, 0, q.y + q.h); g.addColorStop(0, '#ff8a6a'); g.addColorStop(1, '#ee2f62');
      ctx.fillStyle = g; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(q.x, q.y, q.w, q.h - 5, 23); ctx.fill(); ctx.stroke();
      text.draw(ctx, 'みんなに', q.x + q.w / 2, q.y + q.h / 2 - 2, 19, { style: 'white', maxW: q.w - 12 });
    }
    ctx.restore();
  }
}
