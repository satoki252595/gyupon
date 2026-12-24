/**
 * path: 「みちゆき」, the way up through three nights. A cord of lanterns, one per stage, climbs from
 * the bottom of a tall page; the eighth of each night is big and shows who waits there. The page is a
 * real scroller with real buttons (so a thumb, a keyboard and a reader all know what to do) and the
 * picture under it is drawn on the canvas for wherever it stands.
 */
import { drawRope } from '../art/effects';
import { Armed } from './arm';
import type { StageMode } from '../sim/rules';
import type { SaveData } from './save';
import { goalIcon } from './stage-pics';
import { isBoss, isOpen, lineOf, nameOf, nextStage, nightOf, NIGHTS, STAGE_ORDER, starSum } from './stages';
import { STAGES } from '../sim/rules';
import type { Art, View } from './view';

type Ctx = CanvasRenderingContext2D;
type P2 = [number, number];
const TAU = Math.PI * 2;
const STEP = 88, BOSS = 128, SIGN = 74, TOP = 150, FOOT = 128;
/** Height of the band with the name of the page, under the notch. */
const HEAD = 74;

interface Node { m: StageMode; x: number; /** Height above the foot of the page, world units. */ up: number; r: number }
/** The page is the same for every phone: 375 wide, so tall. */
const NODES: Node[] = [], SIGNS: { night: number; up: number }[] = [];
let tall = FOOT;
{
  let night = -1, side = 0;
  for (const m of STAGE_ORDER) {
    if (nightOf(m) !== night) { night = nightOf(m); SIGNS.push({ night, up: tall }); tall += SIGN; side = 0; }
    const boss = isBoss(m), h = boss ? BOSS : STEP;
    NODES.push({ m, x: boss ? 187 : side % 2 ? 286 : 89, up: tall + h / 2, r: boss ? 46 : 27 });
    side++;
    tall += h;
  }
  tall += TOP;
}
/** Sky over each night: top and bottom of the wash, [r, g, b, alpha]. */
const SKY = [[70, 30, 110, 0.1], [226, 92, 40, 0.3], [20, 40, 130, 0.42], [6, 14, 60, 0.6]] as const;

const CSS = `
.gy-path{position:absolute;top:0;bottom:0;left:var(--gs-col-x,0px);width:var(--gs-col-w,100%);z-index:9;overflow-y:auto;overflow-x:hidden;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none}
.gy-path::-webkit-scrollbar{display:none}
.gy-path[hidden]{display:none}
.gy-path div{position:relative;width:100%}
.gy-path button{position:absolute;border:0;padding:0;background:none;border-radius:44px;touch-action:pan-y;-webkit-tap-highlight-color:transparent;cursor:pointer;color:transparent;font-size:1px}
.gy-path button:focus-visible{outline:4px solid #fff}
.gy-path button[disabled]{cursor:default}
`;

export class Path {
  private readonly el = document.createElement('div');
  private readonly page = document.createElement('div');
  private readonly armed = new Armed(this.page);
  /** The scroller begins below the band, this many px down: under it nothing can be tapped. */
  private head = 0;
  private k = 1;
  private d: SaveData | null = null;
  private now: StageMode | null = null;
  private pressed: { m: StageMode; t: number } | null = null;

  constructor(parent: HTMLElement) {
    const s = document.createElement('style');
    s.textContent = CSS;
    document.head.appendChild(s);
    this.el.className = 'gy-path';
    this.el.hidden = true;
    this.el.appendChild(this.page);
    parent.appendChild(this.el);
  }

  get next(): StageMode | null {
    return this.now;
  }
  /** Scrolled by, CSS px. */
  get scroll(): number {
    return this.el.scrollTop;
  }

  show(d: SaveData, v: View, at: StageMode | null, onTap: (m: StageMode) => void): void {
    this.d = d;
    this.now = nextStage(d);
    this.page.replaceChildren(...NODES.map((n) => {
      const b = document.createElement('button'), open = isOpen(d, n.m), st = d.stages[n.m]?.stars ?? 0;
      b.type = 'button';
      b.dataset.stage = n.m;
      b.disabled = !open;
      b.textContent = nameOf(n.m);
      b.setAttribute('aria-label', open ? `${nameOf(n.m)} ${lineOf(n.m)} ほし ${st}` : `${nameOf(n.m)} まだ`);
      b.addEventListener('click', () => { this.pressed = { m: n.m, t: 0 }; onTap(n.m); });
      return b;
    }));
    this.pressed = null;
    this.el.hidden = false;
    this.fit(v);
    const to = NODES.find((n) => n.m === (at ?? this.now ?? STAGE_ORDER.at(-1)))!;
    this.el.scrollTop = (tall - to.up) * this.k - (this.el.clientHeight + this.head) * 0.52;
    this.armed.rest();
  }
  hide(): void {
    this.el.hidden = true;
    this.page.replaceChildren();
  }
  fit(v: View): void {
    if (this.el.hidden) return;
    this.k = v.k;
    this.head = Math.ceil(v.oy + HEAD * v.k);
    this.el.style.top = `${this.head}px`;
    this.page.style.height = `${tall * v.k - this.head}px`;
    [...this.page.children].forEach((e, i) => {
      const n = NODES[i]!, s = (e as HTMLElement).style;
      // the name beside a lantern belongs to its button
      const x0 = isBoss(n.m) ? 60 : n.x < 187 ? 22 : 82, w = isBoss(n.m) ? 255 : 271, h = isBoss(n.m) ? 122 : 80;
      s.left = `${x0 * v.k + v.ox}px`; s.width = `${w * v.k}px`; s.height = `${h * v.k}px`; s.top = `${(tall - n.up - h / 2) * v.k - this.head}px`;
    });
  }

  draw(ctx: Ctx, a: Art, v: View, t: number): void {
    const { d } = this;
    if (!d) return;
    const W = v.fullW, H = v.fullH, ox = v.ox / v.k, off = this.el.scrollTop / this.k; // world units scrolled
    const yOf = (up: number): number => tall - up - off;
    a.far.drawStatic(ctx);
    this.sky(ctx, a, W, H, tall - off - H / 2, t);
    ctx.save();
    ctx.translate(ox, 0);
    // the cord from lantern to lantern
    const seen = (y: number, r: number): boolean => y > -r && y < H + r;
    const P: P2[] = NODES.filter((n) => seen(yOf(n.up), 220)).map((n) => [n.x, yOf(n.up) - 6]);
    if (P.length > 1) {
      const line: P2[] = [];
      for (let i = 1; i < P.length; i++) for (let u = 0; u < 1; u += 0.125) { const [x0, y0] = P[i - 1]!, [x1, y1] = P[i]!, e = u * u * (3 - 2 * u); line.push([x0 + (x1 - x0) * e, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 10]); }
      line.push(P.at(-1)!);
      drawRope(ctx, line, t, { width: 5, mood: 'idle', alpha: 0.85 });
    }
    for (const g of SIGNS) {
      const y = yOf(g.up) - 36;
      if (!seen(y, 40)) continue;
      const w = a.text.width(NIGHTS[g.night]!, 22) + 44;
      ctx.fillStyle = 'rgba(40,14,78,.9)'; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(187 - w / 2, y - 19, w, 38, 19); ctx.fill(); ctx.stroke();
      a.text.draw(ctx, NIGHTS[g.night]!, 187, y + 1, 22, { style: 'gold' });
    }
    NODES.forEach((n, i) => { const y = yOf(n.up); if (seen(y, 90)) this.node(ctx, a, n, i, y, t); });
    ctx.restore();
    this.strip(ctx, a, v, d);
  }

  private sky(ctx: Ctx, a: Art, W: number, H: number, up: number, t: number): void {
    // where between the signs the middle of the page stands
    let i = 0;
    while (i < 3 && up > SIGNS[i + 1]!.up) i++;
    const lo = SIGNS[i]!.up, hi = SIGNS[i + 1]?.up ?? tall, u = Math.max(0, Math.min(1, (up - lo) / (hi - lo) - 0.6) / 0.4);
    const p = SKY[i]!, q = SKY[Math.min(3, i + 1)]!, c = p.map((x, k) => x + (q[k]! - x) * u);
    ctx.fillStyle = `rgba(${c[0]!.toFixed(0)},${c[1]!.toFixed(0)},${c[2]!.toFixed(0)},${c[3]!.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    const moon = i === 3 ? 1 : i === 2 ? u : 0, dusk = i === 1 ? 1 - u : i === 0 ? u : 0;
    if (moon > 0) {
      // it grows over the small one of the far town
      const mx = W * 0.36, my = H * 0.31;
      ctx.globalAlpha = moon; ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(mx, my, 62, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(235,205,140,.5)'; for (const [x, y, r] of [[-20, -14, 13], [18, 10, 17], [-8, 26, 8]] as const) { ctx.beginPath(); ctx.arc(mx + x, my + y, r, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (dusk > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * dusk; const s = W * 1.8; ctx.drawImage(a.fx.glows[0]!, W / 2 - s / 2, H * 0.55, s, s * 0.7); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    if (i === 2) {
      // far fireworks: rings of dots that open and fade
      for (let k = 0; k < 3; k++) {
        const e = (t * 0.28 + k / 3) % 1, r = 74 * (1 - (1 - e) ** 3), x = W * (0.2 + ((k * 0.37 + Math.floor(t * 0.28 + k / 3) * 0.29) % 0.7)), y = H * (0.2 + k * 0.17);
        ctx.fillStyle = ['#ff8ac4', '#ffe27a', '#8ee8ff'][k]!; ctx.globalAlpha = Math.max(0, 1 - e * 1.1) * (1 - u) * 0.9;
        ctx.beginPath(); for (let j = 0; j < 16; j++) for (const g of [1, 0.6]) { const z = (j / 16) * TAU, px = x + Math.cos(z) * r * g, py = y + Math.sin(z) * r * g + e * e * 14; ctx.moveTo(px + 2.4, py); ctx.arc(px, py, 2.4 * (1 - e * 0.5), 0, TAU); } ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  private node(ctx: Ctx, a: Art, n: Node, i: number, y: number, t: number): void {
    const d = this.d!, open = isOpen(d, n.m), st = d.stages[n.m]?.stars ?? 0, now = n.m === this.now, boss = isBoss(n.m), g = STAGES[n.m];
    const down = this.pressed?.m === n.m ? 0.9 : 1, k = (now ? 1 + Math.sin(t * 5) * 0.04 : 1) * down, r = n.r * k, sway = Math.sin(t * 1.7 + i) * 0.05;
    if (open) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = now ? 0.95 : 0.55; const s = r * (now ? 5.4 : 4); ctx.drawImage(a.fx.glows[1]!, n.x - s / 2, y - s / 2, s, s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    ctx.save();
    ctx.translate(n.x, y); ctx.rotate(sway);
    if (now) { ctx.strokeStyle = '#ffe23f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 9 + Math.sin(t * 5) * 2, 0, TAU); ctx.stroke(); }
    if (boss) {
      const need = g.pieces!.find((p) => p.t === 'boss')!.need ?? 'colour', what = need === 'bounce' ? 'ghost' : need === 'pal' ? 'thunder' : 'daruma';
      ctx.globalAlpha = open ? 1 : 0.42;
      a.pieces.draw(ctx, st ? `${what}-win` : what, 0, 0, k * 1.04);
      if (what === 'daruma') a.cast.draw(ctx, 1, 'idle', 0, 23 * k, 12, t);
    } else {
      ctx.globalAlpha = open ? 1 : 0.5;
      a.guests.draw(ctx, 'power', 0, 0, r / 22, 0);
      if (!open) { ctx.fillStyle = 'rgba(22,10,56,.62)'; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r, 0, 0, TAU); ctx.fill(); } else {
        ctx.fillStyle = 'rgba(255,250,225,.92)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TAU); ctx.fill();
        ctx.save(); ctx.scale(r / 22 * 0.95, r / 22 * 0.95); goalIcon(ctx, a, g.goal!, null, 0, 0, t); ctx.restore();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (!open) lock(ctx, n.x, boss ? y + 8 : y, boss ? 1.4 : 1);
    if (open) for (let j = 0; j < 3; j++) star(ctx, n.x + (j - 1) * 17, y + (boss ? 57 : r + 9) + (j === 1 ? 3 : 0), 8.5, j < st);
    if (boss) { a.text.draw(ctx, nameOf(n.m), n.x, y - 60, 17, { style: open ? 'white' : 'dim', maxW: 190 }); return; }
    // the name on the free side
    const left = n.x < 187, x = left ? n.x + 45 : n.x - 45;
    a.text.draw(ctx, nameOf(n.m), x, y - (now ? 9 : 0), 17, { style: open ? 'white' : 'dim', align: left ? 'left' : 'right', maxW: 190 });
    if (now) {
      const w = 82, bx = left ? x + w / 2 + 3 : x - w / 2 - 3, by = y + 16;
      ctx.fillStyle = '#ff4f7a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(bx - w / 2, by - 14, w, 28, 14); ctx.fill(); ctx.stroke();
      a.text.draw(ctx, 'つぎへ', bx, by + 1, 17, { style: 'white' });
    }
  }

  /** Name of the page and the stars so far, over whatever scrolls by. */
  private strip(ctx: Ctx, a: Art, v: View, d: SaveData): void {
    const top = v.oy / v.k, W = v.fullW, h = top + HEAD, gr = ctx.createLinearGradient(0, h - 16, 0, h);
    // nothing shows through behind the title; only its lower edge is soft
    gr.addColorStop(0, 'rgb(24,10,58)'); gr.addColorStop(1, 'rgba(24,10,58,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, h);
    a.text.draw(ctx, 'みちゆき', W / 2, top + 30, 30, { style: 'gold' });
    star(ctx, v.ox / v.k + 24, top + 30, 11, true);
    a.text.draw(ctx, `${starSum(d)}/${STAGE_ORDER.length * 3}`, v.ox / v.k + 40, top + 31, 17, { style: 'white', align: 'left' });
    const b = ctx.createLinearGradient(0, v.fullH - 110, 0, v.fullH);
    b.addColorStop(0, 'rgba(16,6,44,0)'); b.addColorStop(0.6, 'rgba(16,6,44,.8)'); b.addColorStop(1, 'rgba(16,6,44,.9)');
    ctx.fillStyle = b; ctx.fillRect(0, v.fullH - 110, W, 110);
  }
}

function star(ctx: Ctx, x: number, y: number, r: number, on: boolean): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU - Math.PI / 2, d = i % 2 ? r * 0.52 : r; ctx.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); }
  ctx.closePath(); ctx.lineJoin = 'round';
  ctx.strokeStyle = on ? '#7a3a00' : '#2c1e54'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = on ? '#ffd23f' : '#6a5c9c'; ctx.fill();
}
function lock(ctx: Ctx, x: number, y: number, k: number): void {
  ctx.lineCap = 'round';
  for (const [w, c] of [[7 * k, '#22103f'], [3.4 * k, '#d9ccf5']] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y - 3 * k, 5.5 * k, Math.PI, TAU); ctx.stroke(); }
  ctx.fillStyle = '#d9ccf5'; ctx.strokeStyle = '#22103f'; ctx.lineWidth = 2.4 * k; ctx.beginPath(); ctx.roundRect(x - 9 * k, y - 2 * k, 18 * k, 13 * k, 3 * k); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#22103f'; ctx.beginPath(); ctx.arc(x, y + 4 * k, 2.2 * k, 0, TAU); ctx.fill();
}
